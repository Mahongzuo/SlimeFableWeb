const mountainFalls = [];
let waterfallType;
function populate({ type, put, paint, MAP, balRun, gH, district }) {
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
  // crowns may overlap by `lap` of their radii at most, so leaves don't cross leaves (a third cheaper to draw); rows
  // planted first (avenue cypresses) have right of way
  const CELL = 12, planted = new Map(); let nTree = 0, nCut = 0;
  const roomFor = (x, z, r, lap) => {
    const cx = floor(x / CELL), cz = floor(z / CELL), n = ceil((r + 14) * lap / CELL);
    for (let i = cx - n; i <= cx + n; i++) for (let j = cz - n; j <= cz + n; j++) { const c = planted.get(i * 8192 + j); if (c) for (let q = 0; q < c.length; q += 3) if ((x - c[q]) ** 2 + (z - c[q + 1]) ** 2 < ((r + c[q + 2]) * lap) ** 2) return false; }
    const key = cx * 8192 + cz, c = planted.get(key); if (c) c.push(x, z, r); else planted.set(key, [x, z, r]);
    return true;
  };
  // all random numbers are drawn before deciding, so a skipped tree moves nothing else. `walls`: keep the crown off buildings
  const tree = (k, x, y, z, s = 1, seed = (rng() * 256) | 0, lap = 0.69, walls = false) => {
    const ty = trees[k][seed & 1], sc = s * rr(0.85, 1.2), q = qYaw(rng() * TAU), tint = tintOf(k, seed), sy = rr(0.9, 1.15);
    if ((z>382 && z<1520 && x>-100 && x<155 && gH(x,z)<1.5) || (walls && !free(x, z, crowns[ty] * sc * 0.45 - 1.2)) || !roomFor(x, z, crowns[ty] * sc, lap)) { nCut++; return false; }
    put(ty, x, y, z, sc, q, tint, sy); nTree++; return true;
  };
  const shrubDef = [[0.9, 0.8, LT.HYDRANGEA, 40, 0.34, { tile2: LT.BROAD, frac2: 0.5 }], [0.6, 0.55, LT.LAVENDER, 30, 0.34, { up: 1 }], [1.1, 0.9, LT.BLOSSOM, 44, 0.36, { tile2: LT.BROAD, frac2: 0.5 }], [1.0, 1.1, LT.BROAD, 30, 0.46, {}], [0.8, 0.5, LT.BLOSSOM, 30, 0.32, { tile2: LT.LAVENDER, frac2: 0.5 }]];
  const shrubs = shrubDef.map((d, i) => type([meshShrub(11 + i, d[0], d[1], d[2], d[3], d[4] * LEAFK, d[5]), meshShrub(11 + i, d[0], d[1], d[2], ceil(d[3] / 3), d[4] * 1.7 * LEAFK, d[5]), meshShrub(11 + i, d[0], d[1], d[2], 4, d[4] * 3.1 * LEAFK, d[5])], K.LEAF, 120, 290, 1400, 420));
  // flower seeds per kind: hydrangea blue / white / rose, lavender lilac, bougainvillea magenta, mixed
  const SEEDS = [[3, 3, 4, 1], [2, 6], [0, 5, 5, 1], [4], [1, 4, 7, 0]];
  const shrub = (k, x, y, z, s = 1) => put(shrubs[k], x, y, z, s * rr(0.8, 1.3), qYaw(rng() * TAU), tintOf('shrub', SEEDS[k][(rng() * SEEDS[k].length) | 0]), rr(0.85, 1.2));
  // [x, z, radius] claimed by buildings
  const occ = district.occupied, free = (x, z, r) => { for (const o of occ) if ((x - o[0]) ** 2 + (z - o[1]) ** 2 < (r + o[2]) ** 2) return false; return true; };

  const footings=[];
  function villa(x, y, z, yaw, scale=1) {
    const {width,depth}=HALLS.house, hx=(width+1.3)/2, hz=(depth+1.3)/2;
    const c=cos(yaw),s=sin(yaw),heights=[];
    for(const u of [-hx,0,hx])for(const v of [-hz,0,hz])
      heights.push(gH(x+(u*c+v*s)*scale,z+(v*c-u*s)*scale));
    const top=max(y,...heights)+.035,bottom=min(...heights)-.22;
    district.place('house',x,top,z,yaw,scale);
    footings.push({x,z,yaw,scale,top,bottom});
    addStructure(x,bottom,z,yaw,scale,[{x:0,z:0,hx,hz,bottom:0,top:(top-bottom)/scale}]);
  }
  // Reserve the bridgeheads before distributing the gardens.
  for(const b of district.riverBridges){
    for(const [x,z] of [[b.ax,b.az],[b.bx,b.bz]]) {occ.push([x,z,b.hw+2.5]);paint(x,z,b.hw+3,0,255,1);}
  }

  const pick=(x,z)=> h2(floor(x),floor(z))>.62?'bloom':rng()<.48?'pine':'plane';
  for(const {x,y,z,w,d,kind} of district.gardens) {
    tree(kind,x,y,z,kind==='pine'?.71:.80,undefined,.44);
    for(let i=0;i<10;i++){
      const xx=x+rr(-.40,.40)*w,zz=z+rr(-.40,.40)*d;
      shrub(i%4,xx,y,zz,rr(.85,1.4));
    }
  }
  for(const {x,z,axis} of district.neighborhoods) {
    for(let u=-90;u<=90;u+=18)for(const side of [-1,1]){
      const xx=x+(axis==='x'?u:side*6), zz=z+(axis==='x'?side*6:u);
      const spansDoor=district.doors.some(d=>{const dx=xx-d.x,dz=zz-d.z,along=dx*d.dx+dz*d.dz;return along>-2 && along<28 && abs(dx*d.dz-dz*d.dx)<6.8;});
      if(spansDoor) continue;
      tree(side>0?'plane':'bloom',xx,gH(xx,zz),zz,.66,undefined,.55);
    }
  }
  // Reserve straight ceremonial approaches; garden paths wander along the eastern water.
  for(const side of [-1,1]){
    for(let z=242;z<405;z+=12){
      const x=side*16,h=gH(x,z);
      if(free(x,z,2.7) && abs(gH(x+1,z)-gH(x-1,z))<1)
        tree('cypress',x,h-.06,z,.80);
    }
    for(const x of [28,47,67,88])for(const z of [-143,-168])tree('bloom',side*x,LAND,z,.68);
    for(const z of [127,147,164])tree('cypress',side*39,LAND,z,.67);
  }
  for(let x=-CITY_X+8;x<CITY_X;x+=9)for(let z=-CITY_Z+8;z<CITY_Z;z+=9){
    const X=x+rr(-3,3),Z=z+rr(-3,3);
    if(abs(X)<INNER_X+3 && abs(Z)<INNER_Z+3 || cityWet(X,Z)||cityPaved(X,Z)||!free(X,Z,4))continue;
    const inGarden=X>177 && X<345 && Z>-159 && Z<173;
    if(inGarden && (abs(Z-45)<11 || abs(X-250)<12))continue;
    const rim=1-sstep(0,55,min(CITY_X-abs(X),CITY_Z-abs(Z)));
    const canopy=mix(inGarden?.48:.21,woodAt(X,Z)>.62?.62:.055,rim);
    if(rng()<canopy)tree(pick(X,Z),X,LAND,Z,rr(.7,1.0));
    else if(rng()<.35)shrub(2,X,LAND,Z,1.1);
  }
  // outer shelf: villas, woods, shore rocks
  const inWood = (x, z) => woodAt(x, z) > 0.62;
  const onMap = (x, z, ch) => (abs(x) < 1023 && abs(z) < 1023 ? MAP[(floor(z + 1024) * 2048 + floor(x + 1024)) * 4 + ch] : 0);
  for (let i = 0, n = 0; i < 900 && n < 46; i++) {
    const t = rng() * TAU, r = rr(455, 800), x = r * cos(t), z = r * sin(t);
    if ((abs(x)<CITY_X+18 && abs(z)<CITY_Z+18) || coastR(t) - r < 45 || avenueDistance(x, z) < 20 || !free(x, z, 22) || abs(angd(t, PI / 2)) < 0.85 || riverDist(x, z) < 45) continue;
    const h = gH(x, z); if (abs(gH(x + 6, z) - h) + abs(gH(x, z + 6) - h) > 1.3 || h < 6) continue;
    villa(x, h - 0.1, z, rng() * TAU); n++; paint(x, z, 15, 3, 0, 6);
    for (let k = 0; k < 9; k++) { const b = rng() * TAU, q = rr(10, 20), X = x + q * cos(b), Z = z + q * sin(b); tree(k < 3 ? 'cypress' : pick(X, Z), X, gH(X, Z), Z); }
    for (let k = 0; k < 14; k++) { const b = rng() * TAU, q = rr(8.5, 13), X = x + q * cos(b), Z = z + q * sin(b); shrub((rng() * 5) | 0, X, gH(X, Z), Z); }
  }
  for (let gx = -1000; gx < 1000; gx += 8) for (let gz = -1000; gz < 1000; gz += 8) {
    const x0 = gx + 4, z0 = gz + 4, r = hypot(x0, z0), t = atan2(z0, x0); if (r < shelfEdge(t) + 14 || coastR(t) - r < 12 || r > 1050) continue;
    if (avenueDistance(x0, z0) < 9 || !free(x0, z0, 6) || riverDist(x0, z0) < 19) continue;
    if (inWood(x0, z0)) { const x = gx + rr(0, 8), z = gz + rr(0, 8); tree(pick(x, z), x, gH(x, z), z, 1.1, undefined, 0.6); } // woods: a closed canopy, crowns may meet
    else if (rng() < 0.05 && onMap(x0, z0, 3) < 80) { const x = gx + rr(0, 8), z = gz + rr(0, 8); tree(rng() < 0.5 ? 'cypress' : 'olive', x, gH(x, z), z); } // a lone tree, not in a tilled field
  }
  // Medium: coarse level from 150 m; Low: only a coarse one
  const rocks = [1, 2, 3].map((s) => type(QL([meshRock(s)], [meshRock(s), meshRock(s, 4)], [meshRock(s, 3)]), K.SOLID, LV === 1 ? 150 : 1e9, 1e9, 1500));
  for (let t = 0; t < TAU; t += 0.004) {
    if (abs(angd(t, PI / 2)) < 0.8 || rng() < 0.35) continue;
    const r = coastR(t) + rr(-16, 26), x = r * cos(t), z = r * sin(t), h = gH(x, z); if (h > 3.5 || h < -3) continue;
    put(rocks[(rng() * 3) | 0], x, h - 0.2, z, rr(0.8, 4.2), qMul(qYaw(rng() * 6), qAxis(1, 0, 0.3, rr(-0.5, 0.5))), 0xffffffff, rr(0.6, 1.1));
  }
  // forest on the lower mountain slopes, thinning with height
  for (let gx = -2900; gx < 3100; gx += 15) for (let gz = -3300; gz < 1600; gz += 15) {
    const x = gx + rr(0, 15), z = gz + rr(0, 15), r = hypot(x, z); if (r < 700 || (abs(r-crestRadius(atan2(z,x))) > 270 && northOf(x,z)<.25) || (r < 820 && !free(x,z,7))) continue;
    const h = gH(x, z); if (h < 12 || h > 330 + 130 * fbm(x / 300, z / 300, 2)) continue;
    if (abs(gH(x + 8, z) - h) + abs(gH(x, z + 8) - h) > 16 || fbm(x / 210 + 1, z / 210 + 5, 3) < 0.36 + h / 1400 || riverDist(x, z) < 15) continue;
    tree(rng() < 0.55 ? 'pine' : rng() < 0.6 ? 'plane' : 'cypress', x, h, z, rr(1.2, 1.9), undefined, 0.55);
  }

  // farmland: lanes, farms, orchards, hedges and walls
  // what stands on the parcels (painted in world.js); the wild land below uses the second random stream
  rng = rngB;
  // clear of canal, coast, river, approach roads, harbour and buildings
  const open = (x, z, m = 3) => { const r = hypot(x, z), t = atan2(z, x); return r - shelfEdge(t) > 26 && coastT(t) - r > 28 && riverDist(x, z) > RIV_SHELF + 6 && avenueDistance(x, z) > 8.5 && abs(angd(t, PI / 2)) > 48 * DEG && free(x, z, m); };
  // is a circle clear of the trees planted so far?
  const noTree = (x, z, r) => { const cx = floor(x / CELL), cz = floor(z / CELL), n = ceil((r + 8) / CELL); for (let i = cx - n; i <= cx + n; i++) for (let j = cz - n; j <= cz + n; j++) { const c = planted.get(i * 8192 + j); if (c) for (let q = 0; q < c.length; q += 3) if ((x - c[q]) ** 2 + (z - c[q + 1]) ** 2 < (r + c[q + 2] * 0.5) ** 2) return false; } return true; };
  const tHedge = [0, 1].map((v) => type([0, 1, 2].map((l) => meshHedge(v, l)), K.LEAF, 110, 260, 1500, 500)), tWall = type([meshFieldWall()], K.SOLID, 1e9, 1e9, 1300);
  const FIELDSTONE = rgb(0.74, 0.69, 0.62); // darker than the shore rocks
  const NBAND = 18, LANES = [2, 5], secLen = (b) => plotWidth;
  // Two cross-field lanes follow row boundaries in the floodplain.
  for (const b of LANES) { const n = parcelN(b); for (let v = 0; v < n; v += 1.5 / secLen(b)) { const [x, z] = parcelPt(b, v, b); if (open(x, z, 4)) { paint(x, z, 1.5, 0, 255, 1.3); paint(x, z, 2.4, 3, 0, 1.5); paint(x, z, 1.4, 2, 0, 1.5); } } }
  let nFarm = 0, nEdge = 0;
  for (let b = 0; b < NBAND; b++) for (let s = 0, n = parcelN(b); s < n; s++) {
    const use = parcelUse(b, s); if (!use.farm) continue;
    // a farmstead with trees in the corner of every other parcel with level ground
    if (h2(b * 3 + 1, s * 11 + 5) < 0.5) {
      const [x, z] = parcelPt(b + 0.24, s + 0.26, b), h = gH(x, z);
      if (open(x, z, 15) && noTree(x, z, 11) && h > 6 && abs(gH(x + 8, z) - h) + abs(gH(x, z + 8) - h) < 1.1) {
        const yaw = -atan2(z, x) + (rng() < 0.5 ? 0 : PI) + rr(-0.3, 0.3);
        villa(x,h-.12,z,yaw,rr(.95,1.1)); nFarm++; paint(x, z, 13, 3, 0, 4); paint(x, z, 12, 2, 0, 3); paint(x, z, 9.5, 0, 255, 3);
        for (let k = 0; k < 5; k++) { const a = rng() * TAU, q = rr(12.5, 17), X = x + q * cos(a), Z = z + q * sin(a); tree(k < 2 ? 'cypress' : k < 4 ? 'olive' : 'plane', X, gH(X, Z), Z); }
        for (let k = 0; k < 6; k++) { const a = rng() * TAU, q = rr(11.5, 14), X = x + q * cos(a), Z = z + q * sin(a); shrub((rng() * 5) | 0, X, gH(X, Z), Z); }
      }
    }
    // orchard rows following the parcel
    if (use.kind === 4) for (let fu = 0.1; fu < 0.92; fu += 7.6 / PB) for (let fv = 0.08; fv < 0.94; fv += 7.6 / secLen(b)) {
      const [x, z] = parcelPt(b + fu, s + fv, b); if (open(x, z, 5)) tree(use.id < 0.5 ? 'olive' : 'bloom', x, gH(x, z), z, 0.62, undefined, 0.6);
    }
  }
  // a boundary from one parcel corner to the next: nothing, hedge, dry-stone wall or tree row; pts ~6 m apart
  const edgeRun = (pts, pick01) => {
    const kind = pick01 < 0.26 ? 0 : pick01 < 0.62 ? 1 : pick01 < 0.8 ? 2 : 3, sort = ['cypress', 'olive', 'plane'][floor(pick01 * 97) % 3]; if (!kind) return;
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], c = pts[i + 1], x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2, L = hypot(c[0] - a[0], c[1] - a[1]), y = gH(x, z); if (L < 2 || y < 3 || !open(x, z) || onMap(x, z, 0) > 60) continue;
      const q = qYaw(-atan2(c[1] - a[1], c[0] - a[0])), k = L / 6.2; nEdge++;
      if (kind === 1) put(tHedge[i & 1], x, y - 0.1, z, k, q, tintOf('shrub', 0), rr(0.85, 1.25) / k);
      else if (kind === 2) {
        put(tWall, x, y, z, k, q, FIELDSTONE, 1 / k);
        addStructure(x,y,z,-atan2(c[1]-a[1],c[0]-a[0]),1,
          [{x:0,z:0,hx:L/2,hz:.36*k,bottom:-.5,top:1.05}]);
      }
      else if (i % 2 === 0) tree(sort, x, y, z, 0.85, undefined, 0.6);
    }
  };
  const line = (n, f) => { const p = []; for (let i = 0; i <= n; i++) p.push(f(i / n)); return p; };
  for (let b = 0; b < NBAND; b++) for (let s = 0, n = parcelN(b), sl = secLen(b); s < n; s++) {
    const use = parcelUse(b, s), m = parcelPt(b - 0.1, s + 0.5, b), pin = parcelAt(m[0], m[1]), lane = LANES.includes(b);
    // inner edge (a lane has one each side), then the edge towards the next sector
    if (use.farm || parcelUse(pin.b, pin.s).farm) for (const off of lane ? [-3.3, 3.3] : [0]) edgeRun(line(max(1, round(sl / 6.2)), (f) => parcelPt(b + off / PB, s + f, b)), h2(b * 13 + 7 + (off > 0 ? 50 : 0), s * 5 + 2) * (lane ? 0.74 : 1) + (lane ? 0.26 : 0));
    if (use.farm || parcelUse(b, (s + 1) % n).farm) edgeRun(line(10, (f) => parcelPt(b + f, s + 1, b)), h2(b * 13 + 1, s * 5 + 2));
  }
  if (AUTO) console.log(`farms ${nFarm} · boundary segments ${nEdge}`);

  // wild land: bushes, flower drifts, boulders
  // wherever nothing else stands, on the shelf and the open foothills
  const wild = (x, z, hill) => {
    const dn = fbm(x / 75 + 2.2, z / 75 + 9.1, 2), q = rng();
    if (q < 0.12 + 0.5 * sstep(0.4, 0.7, dn)) { // bushes, alone or a few
      for (let i = 0, n = 1 + ((rng() * 3) | 0); i < n; i++) { const X = x + rr(-3.5, 3.5), Z = z + rr(-3.5, 3.5); put(shrubs[3], X, gH(X, Z) - 0.1, Z, rr(1.3, 2.7), qYaw(rng() * TAU), tintOf(rng() < 0.4 ? 'olive' : 'shrub', 4), rr(0.7, 1.1)); }
    } else if (q < 0.75 && fbm(x / 38 + 6.1, z / 38 + 1.7, 2) > 0.58) { // a drift of one flower
      const k = [1, 4, 0, 2][floor(fbm(x / 160 + 3, z / 160 + 8, 2) * 8) & 3]; for (let i = 0; i < 4; i++) { const X = x + rr(-5, 5), Z = z + rr(-5, 5); shrub(k, X, gH(X, Z), Z, 0.8); }
    } else if (q > (hill ? 0.8 : 0.9)) { // boulders, half sunk
      for (let i = 0, n = 1 + ((rng() * 3) | 0); i < n; i++) { const X = x + rr(-4, 4), Z = z + rr(-4, 4), s = rr(0.5, hill ? 3.2 : 1.9); put(rocks[(rng() * 3) | 0], X, gH(X, Z) - 0.3 * s, Z, s, qMul(qYaw(rng() * 6), qAxis(1, 0, 0.3, rr(-0.4, 0.4))), FIELDSTONE, rr(0.6, 1.1)); }
    }
  };
  for (let gx = -1160; gx < 1160; gx += 13) for (let gz = -1160; gz < 1160; gz += 13) {
    const x = gx + rr(0, 13), z = gz + rr(0, 13), r = hypot(x, z), t = atan2(z, x);
    if (r < shelfEdge(t) + 16 || r > 1160 || coastT(t) - r < 8 || abs(angd(t, PI / 2)) < 45 * DEG || onMap(x, z, 3) > 80 || onMap(x, z, 0) > 80 || avenueDistance(x, z) < 7 || riverDist(x, z) < RIV_SHELF || !free(x, z, 2) || gH(x, z) < 2.5) continue;
    wild(x, z, false);
  }
  for (let gx = -2900; gx < 3100; gx += 16) for (let gz = -3400; gz < -500; gz += 16) {
    const x = gx + rr(0, 16), z = gz + rr(0, 16), r = hypot(x, z); if (r <= 1160 || northOf(x, z) < 0.15 || riverDist(x, z) < RIV_SHELF) continue;
    const h = gH(x, z); if (h < 2.5 || h > 520 || abs(gH(x + 8, z) - h) + abs(gH(x, z + 8) - h) > 11) continue;
    wild(x, z, true);
  }
  rng = rngA;

  // the river and the mountain waterfalls
  // river: a ribbon at the level layout.js found, white where its bed drops, a fall above its source. At the mouth it
  // runs a few metres into the canal, just under its surface (against z-fighting). FALL params: a across, b bed steepness.
  const rv = new MB(4096), fm = new MB(1 << 14), RV = river(), tops = []; rv.mat = 0; rv.ea = 0; fm.mat = M.FALL;
  { let pa = -1, pb = -1, qa = -1, qb = -1, py = WATER;
    for (let z = RIV_MOUTH.z + 4; z > RV.zh + 34; z -= 3) {
      const x = riverX(z), y = riverLevel(z) - (z > RIV_MOUTH.z - 2 ? 0.012 : 0), dx = riverX(z - 1) - x, l = hypot(dx, 1), w = RIV_SHELF - 2, v = 5;
      const A = rv.v(x - w / l, y, z - w * dx / l, 0, 1, 0), B = rv.v(x + w / l, y, z + w * dx / l, 0, 1, 0); if (pa >= 0) rv.quad(pa, A, B, pb); pa = A; pb = B;
      const sl = (y - py) / (3 * l); fm.eb = round(clamp(sl * 2.5, 0, 1) * 255);
      fm.ea = 0; const C = fm.v(x - v / l, y + 0.1, z - v * dx / l, 0, 1, 0.3); fm.ea = 255; const D = fm.v(x + v / l, y + 0.1, z + v * dx / l, 0, 1, 0.3); if (qa >= 0 && sl > 0.16) fm.quad(qa, C, D, qb); qa = C; qb = D; py = y;
    } }
  put(type([rv.build()], K.WATER), 0, 0, 0);
  // a one-arched bridge carries the quay over the mouth, between abutments closing the quay wall
  { const cm = new MB(2048), t = RIV_MOUTH.t, R = shelfEdge(t) + 0.33, tx = -sin(t), tz = cos(t), cx = R * cos(t), cz = R * sin(t), L = RIV_GAP + 1.2;
    bridge(cm, cx - tx * L, cz - tz * L, cx + tx * L, cz + tz * L, 2.4, 10.31, 10.31, 0.3, 1, FLOOR_Y.out);
    for (const sd of [-1, 1]) { cm.fr = [cx + tx * sd * (L + 0.9), 0, cz + tz * sd * (L + 0.9), tx, -tz, 1]; cm.mat = M.QUAY; cm.box(-1.7, FLOOR_Y.out - 0.2, -2.9, 1.7, 10.2, 2.9, 0.08, false); cm.mat = M.TRIM; cm.box(-1.8, 10.2, -3, 1.8, 10.4, 3, 0.05); cm.fr = null; }
    put(type([cm.build()], K.SOLID), 0, 0, 0); occ.push([cx, cz, 14]); }
  const grad = (x, z) => [(gH(x + 4, z) - gH(x - 4, z)) / 8, (gH(x, z + 4) - gH(x, z - 4)) / 8];
  // walk the fall line a step at a time; keeps its heading across the mountains' level benches. Returns the points
  const fallLine = (x, z, sg, step, n, stop) => {
    const pts = []; let dx = 0, dz = -sg, flat = 0;
    for (let i = 0; i < n; i++) {
      const [gx, gz] = grad(x, z), g = hypot(gx, gz), k = min(1, g / 0.12); flat = g < 0.05 ? flat + 1 : 0;
      if (g > 1e-3) { dx = dx * (1 - k) + sg * gx / g * k; dz = dz * (1 - k) + sg * gz / g * k; const l = hypot(dx, dz) || 1; dx /= l; dz /= l; }
      pts.push([x, z, g, dx, dz]); if (flat * step > 60 || stop(x, z)) break;
      x += dx * step; z += dz * step;
    }
    return pts;
  };
  // the river's fall: the way up the face from the source, reversed
  tops.push(fallLine(riverX(RV.zh + 40), RV.zh + 40, 1, 1.6, 280, (x, z) => gH(x, z) > 330).reverse());
  for (const fx of FALL_X) {
    // the others start above the steepest place on their line and find their own way down
    let z = -1300, best = 0;
    for (let q = -1250; q > -2700; q -= 12) { const h = gH(fx, q), g = abs(gH(fx, q - 6) - gH(fx, q + 6)) / 12; if (h > 110 && h < 420 && g > best) { best = g; z = q; } }
    const up = fallLine(fx, z, 1, 4, 16, () => false), p = up[up.length - 1]; tops.push(fallLine(p[0], p[1], -1, 1.6, 420, (x, z) => riverDist(x, z) < 4));
  }
  // each lies on the rock: five points across on the mesh (gH), a hand above it, 1.6 m steps; narrow where steep
  mountainFalls.length=0;
  for (const path of tops) {
    let prev = null, d = 0; const x0 = path[0][0];
    const footprint=[];
    for (const [x, z, g, dx, dz] of path) {
      const wd = mix(7, 3.6, sstep(0.3, 0.9, g)) * (0.75 + 0.5 * fbm((d += 1.6) * 0.07 + x0, 3.3, 2)), row = [], [gx, gz] = grad(x, z);
      footprint.push([x,z,wd]);
      fm.eb = round(sstep(0.15, 0.7, g) * 255);
      for (let k = -2; k <= 2; k++) { const px = x - dz * wd * k / 2, pz = z + dx * wd * k / 2; fm.ea = round((k + 2) / 4 * 255); row.push(fm.v(px, gH(px, pz) + 0.12 + 0.2 * (1 - abs(k) / 2), pz, -gx, 1, -gz)); }
      if (prev) for (let k = 0; k < 4; k++) fm.quad(prev[k], row[k], row[k + 1], prev[k + 1]);
      prev = row;
    }
    mountainFalls.push(footprint);
  }
  if (AUTO) console.log('falls from ' + tops.map((p) => `${p[0][0].toFixed(0)},${gH(p[0][0], p[0][1]).toFixed(0)},${p[0][1].toFixed(0)} (${p.length} steps)`).join(' · '));
  fm.ea = fm.eb = 0;
  waterfallType=type([fm.build()], K.SOLID, 1e9, 1e9, 1e9, 0, NO_NEAR);
  put(waterfallType, 0, 0, 0);

  // The original hall already supplies the cap. Four side faces bridge the
  // local slope beneath it, shared by every farmstead and country villa.
  const foot=new MB(), hx=(HALLS.house.width+1.3)/2, hz=(HALLS.house.depth+1.3)/2;
  foot.mat=M.ASHLAR;
  for(const side of [-1,1]){
    foot.poly([[side*hx,0,-hz],[side*hx,1,-hz],[side*hx,1,hz],[side*hx,0,hz]],[side,0,0]);
    foot.poly([[-hx,0,side*hz],[hx,0,side*hz],[hx,1,side*hz],[-hx,1,side*hz]],[0,0,side]);
  }
  const footingType=type([foot.build()],K.SOLID);
  for(const {x,z,yaw,scale,top,bottom} of footings)
    put(footingType,x,bottom,z,scale,qYaw(yaw),0xffffffff,(top-bottom)/scale);

  if (AUTO) console.log(`trees ${nTree} (${nCut} left out for room)`);
}
