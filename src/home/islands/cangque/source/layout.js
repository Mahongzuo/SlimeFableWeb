// world layout: shared by the meshes, the planting and the shaders
// metres, +Y up, city centre at the origin, +Z south (harbour), -Z north (mountains); x = r cos t, z = r sin t
const WATER = 6.5, LAND = 10;
const PULSE = 12; // seconds between beats of the city's energy pulse
const SEA_GROW = 1.034; // each sea ring this much wider than the last (meshSea, and the swell's fade in the shader)
const SUN = vnorm([-0.80, 0.53, 0.49]); // towards the sun: low in the south-west (golden hour)
const CITY_X=374,CITY_Z=370;
const shelfEdge=t=>min(CITY_X/max(.00001,abs(cos(t))),CITY_Z/max(.00001,abs(sin(t))));
const avenueDistance=(x,z)=>min(abs(x),abs(z+18));
const angd = (a, b) => { let d = (a - b) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; return d; };
const bump = (x) => (abs(x) < 1 ? cos(x * PI / 2) ** 2 : 0);
// A broken limestone escarpment encloses the inhabited basin. Both headlands
// descend into one inlet on the axis of the existing passenger wharf.
const northOf = (x, z) => { const az = atan2(x, -z) / DEG; return sstep(-52, -30, az) * (1 - sstep(62, 88, az)); };
function crestRadius(t) {
  return 1030 + 110*cos(2*t+.5) + 96*sin(3*t-.6) + 57*cos(5*t+1.1) + 32*sin(9*t);
}
function coastR(t) {
  const angle = abs(angd(t,PI/2));
  const outer = crestRadius(t) + 420 + 50*cos(7*t) + 2400*northOf(cos(t),sin(t));
  const port = (480 + 8*sin(4*t)) / max(.5,sin(t));
  return mix(port,outer,sstep(.064,.236,angle));
}
function basinRelief(x,z,r,t) {
  const distance = r-crestRadius(t);
  if (distance < -375 || distance > 395) return 0;
  const mouth = sstep(.075,.247,abs(angd(t,PI/2)));
  if (!mouth) return 0;
  const spur = 52*(fbm(x/150+2,z/150+9,3)-.5);
  const d = distance + spur;
  const backbone = bump(d/350);
  const ledges = ridge(x/175+7,z/175+11,4);
  const crown = 150 + 102*(.5+.5*sin(5*t-.4)) + 87*ledges + 52*ridge(x/67,z/67,3);
  const shoulder = 78*bump((d+138+45*sin(8*t))/192);
  return mouth*(backbone*crown + shoulder*(.64+.65*ledges));
}
// tabulated coastR, for the many lookups in coastD
const CTN = 4096, CTAB = new Float32Array(CTN + 1); for (let i = 0; i <= CTN; i++) CTAB[i] = coastR(i / CTN * TAU);
const coastT = (t) => { let u = t / TAU; u = (u - floor(u)) * CTN; const i = min(u | 0, CTN - 1); return CTAB[i] + (CTAB[i + 1] - CTAB[i]) * (u - i); };
const CD = [0.25, 0.5, 1, 1.75, 2.75, 4, 6, 9, 13, 18, 24].flatMap((d) => [d * DEG, -d * DEG]), CDC = CD.map((d) => cos(d));
// signed distance to the coast (positive on land) in any direction, so the land slopes down where the coast
// runs towards the centre instead of ending in a wall
const coastD = (r, t, rc) => {
  let d2 = (rc - r) ** 2;
  for (let i = 0; i < CD.length; i++) { const R = coastT(t + CD[i]), q = r * r + R * R - 2 * r * R * CDC[i]; if (q < d2) d2 = q; }
  return (rc > r ? 1 : -1) * sqrt(d2);
};
// The upland river joins the narrow feeder at the northern edge of the town.
const riverX = (z) => 112 + sstep(-430, -620, z) * (150 * sin(z / 140) + 60 * sin(z / 53 + 1)) + (z + 400) * -0.12;
// land before the river and the sea shape it: shelf, terraced fields, mountains
const landH = (x, z, r, ro, rc, north, dC) => {
  const und = (fbm(x / 260 + 3, z / 260 + 7, 4) - 0.5) * 2;
  // the shelf: rolls gently, tilts down to the coast, rises towards the northern mountains
  const k = sstep(0, 1, (r - ro) / 240);
  let h = LAND + k * (und * 7 + 3.5 - 5.5 * sstep(0, 1, (r - ro) / (rc - ro)) * (1 - north)) + north * sstep(520, 1000, r) * 34 * sstep(20, 420, dC);
  // terraced fields along the contours of gentle slopes
  const terr = sstep(40, 120, r - ro) * (1 - sstep(700, 1000, r) * north);
  const st = h / 1.5, sf = st - floor(st); h = mix(h, (floor(st) + sstep(0.72, 0.96, sf)) * 1.5, terr * 0.85);
  // mountains: ridged limestone falling to the sea over a kilometre or more; crags only where a patchy noise allows
  const ms = sstep(40, 1300, dC), mk = north * sstep(1250, 2700, r) * (0.75 + 0.5 * fbm(x / 900 + 9, z / 900 + 2, 2)) * ms * (0.3 + 0.7 * ms);
  if (mk > 0) {
    let m = ridge(x / 720 + 5.2, z / 720 + 1.7, 7) * 620 + (ridge(x / 150 + 2, z / 150 + 9, 4) - 0.3) * 60 + fbm(x / 60, z / 60, 3) * 18;
    // limestone beds ~90 m apart weathered into face-bench-face steps; they dip across the range and show only in parts
    const cb = fbm(x / 340 + 3.3, z / 340 + 8.1, 2), dip = 150 * (fbm(x / 520 + 1.9, z / 520 + 6.4, 2) - 0.5) + 30 * (fbm(x / 95 + 4.4, z / 95 + 0.7, 2) - 0.5);
    const k = (m + dip) / 92, bench = (floor(k) + sstep(0.22, 0.6, k - floor(k))) * 92 - dip;
    m = mix(m, bench, 0.85 * sstep(0.4, 0.62, cb) * sstep(70, 170, m)) * 0.86;
    h += mk * m;
  }
  return h + basinRelief(x,z,r,atan2(z,x));
};
const landRaw = (x, z) => { const r = hypot(x, z), t = atan2(z, x), rc = coastR(t); return landH(x, z, r, shelfEdge(t), rc, northOf(x, z), coastD(r, t, rc)); };
// river water level every 3 m north from z = -350 (inside the feeder): traced up from the mouth to where the
// mountain steepens (the source), then back down, never rising, so the water always lies below its valley
const RIV_Z0 = -350, RIV_DZ = 3, RIV_N = 650;
let RIV = null;
const river = () => {
  if (RIV) return RIV;
  const y = new Float32Array(RIV_N + 1), b = new Float32Array(RIV_N + 1);
  for (let i = 0; i <= RIV_N; i++) { const z = RIV_Z0 - i * RIV_DZ, x = riverX(z); b[i] = min(landRaw(x - 9, z), landRaw(x, z), landRaw(x + 9, z)); }
  let head = 12, hi = -1e9;
  for (let i = 12; i <= RIV_N; i++) { if (b[i] > hi) { hi = b[i]; head = i; } if (b[i] < hi - 40 || b[i] > 150) break; }
  y[head] = b[head] - 0.8;
  for (let i = head - 1; i >= 0; i--) y[i] = max(WATER, min(y[i + 1], b[i] - 0.8, WATER + max(0, i * RIV_DZ - 100) * 0.06));
  for (let k = 0; k < 2; k++) { let p = y[0]; for (let i = 1; i < head; i++) { const c = y[i]; y[i] = (p + 2 * c + y[i + 1]) / 4; p = c; } }
  for (let i = head + 1; i <= RIV_N; i++) y[i] = y[head];
  return (RIV = { y, head, zh: RIV_Z0 - head * RIV_DZ });
};
const riverLevel = (z) => { const R = river(), u = clamp((RIV_Z0 - z) / RIV_DZ, 0, RIV_N - 1e-3), i = u | 0; return R.y[i] + (R.y[i + 1] - R.y[i]) * (u - i); };
// distance to the river's centre line (1e9 where there is none)
const riverDist = (x, z) => { if (z > RIV_Z0 || z < river().zh) return 1e9; const xr = riverX(z); return abs(x - xr) / hypot(riverX(z - 1) - xr, 1); };
// The mountain terrain meets the town mesh at the northern inlet, with RIV_GAP metres on either side
// under a one-arched bridge (city.js). RIV_SHELF: how far the river's low banks reach from its centre line.
const RIV_GAP = 8.4, RIV_SHELF = 12;
const RIV_MOUTH = (() => { let a = -440, b = RIV_Z0; for (let i = 0; i < 40; i++) { const z = (a + b) / 2, x = riverX(z); if (hypot(x, z) > shelfEdge(atan2(z, x))) a = z; else b = z; } const x = riverX(a); return { x, z: a, t: atan2(a, x), r: hypot(x, a) }; })();
// Signed distance to the dredged approach, turning basin and inner harbour.
const fairwayMarks=[[0,1500],[0,1040],[21,833],[51,706],[63,616],[66,495]];
function harborBedDistance(x,z){
  if(x< -105 || x>161 || z<350 || z>1550)return 1e5;
  const bx=abs(x-70)-35,bz=abs(z-467)-63;
  let d=hypot(max(0,bx),max(0,bz))+min(0,max(bx,bz))-8;
  d=min(d,hypot(x-66,z-536)-43);
  for(let i=1;i<fairwayMarks.length;i++){
    const [ax,az]=fairwayMarks[i-1],[ex,ez]=fairwayMarks[i];
    const dx=ex-ax,dz=ez-az,u=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
    d=min(d,hypot(x-ax-dx*u,z-az-dz*u)-26);
  }
  return d;
}
// Height of the surrounding countryside and sea bed.
const terrainH = (x, z) => {
  const r = hypot(x, z), t = atan2(z, x), ro = shelfEdge(t), rc = coastR(t), north = northOf(x, z), d = coastD(r, t, rc);
  let h = landH(x, z, r, ro, rc, north, d);
  // river valley: a 9 m bed, a slope, a low shelf of gravel and grass, then a V cut into higher ground; a levee where
  // the land falls away. Banks wander a metre or two (not at the mouth, under the quay).
  const rd = riverDist(x, z);
  if (rd < 420) {
    const L = riverLevel(z), q = rd + (fbm(x / 23 + 7.7, z / 23 + 3.1, 2) - 0.5) * 3.2 * sstep(RIV_MOUTH.z - 4, RIV_MOUTH.z - 40, z);
    // over its last 30 m the bed sinks to the canal's floor, so the waters meet at one depth and colour
    const dp = mix(1.6, WATER - FLOOR_Y.out, sstep(RIV_MOUTH.z - 30, RIV_MOUTH.z - 2, z));
    const g = q < 4.5 ? L - dp : q < 8 ? L - dp + (q - 4.5) * (dp / 3.5) : q < RIV_SHELF ? L + (q - 8) * 0.14 : clamp(h, L + 0.56 - (q - RIV_SHELF) * 0.5, L + 0.56 + (q - RIV_SHELF) * 0.5);
    h = mix(h, g, sstep(RIV.zh, RIV.zh + 30, z));
  }
  if(abs(x)<105 && z>390) h=mix(h,LAND,sstep(112,98,abs(x))*sstep(390,420,z));
  // coast: cliffs or shelving beaches, then the sea bed
  const cw = 24 + 70 * sstep(0.35, 0.7, fbm(t * 6 + 4, 1.5, 2)), harbour = abs(angd(t, PI / 2)) < 41 * DEG;
  const sea = -1.2 - min(60, max(0, -d) * 0.035) - 4 * sstep(0, 60, -d) + (fbm(x / 23, z / 23, 3) - 0.5) * 2.2 * sstep(0, 30, -d);
  h = mix(sea, h, sstep(-cw * (harbour ? 0.05 : 0.5), cw * (harbour ? 0.2 : 0.5), d));
  // Leave underwater clearance for arriving vessels even at the head of the basin.
  const harborDistance=harborBedDistance(x,z);
  if(harborDistance<16)h=min(h,-8.8+.28*fbm(x/27,z/27,2)+max(0,harborDistance)*1.3);
  // low hazy islands far out
  for (const [ix, iz, ir, ih] of ISLES) { const q = hypot(x - ix, z - iz) / ir; if (q < 1) h = max(h, -6 + (ih + 6) * (1 - q * q) ** 2 * (0.6 + 0.8 * fbm(x / 300, z / 300, 3))); }
  return h;
};
// farmland on the shelf
// Cropped strips follow the two floodplain directions. Alternating rows shift their boundaries.
const PB=110, plotWidth=80, woodAt=(x,z)=>fbm(x/95+7,z/95+3,3);
const parcelN=()=>28;
const parcelAt=(x,z)=>{
  const u=(z+1060)/PB,b=floor(u),v=(x+1120-.13*z)/plotWidth+.32*(b&1),s=floor(v);
  return {b,s,u,v,edge:min(min(u-b,1-u+b)*PB,min(v-s,1-v+s)*plotWidth)};
};
const parcelPt=(u,v,b)=>{const z=u*PB-1060;return [(v-.32*(b&1))*plotWidth-1120+.13*z,z];};
// parcel use: 0 pasture, 1 wheat, 2 lavender, 3 vines, 4 orchard, 5 ploughed, 6 green crop, plus an id (0-1) for
// per-parcel variety. Land near the coast, river, canal or in the woods is pasture.
const PKIND = [1, 1, 2, 3, 3, 5, 6, 4, 4, 0], parcels = new Map();
const parcelUse = (b, s) => {
  const key = b * 4096 + s; let p = parcels.get(key);
  if (!p) {
    const [x, z] = parcelPt(b + 0.5, s + 0.5, b), r = hypot(x, z), t = atan2(z, x), id = h2(b * 31 + 5, s), d = coastT(t) - r;
    const farm = r < crestRadius(t)-250 && b >= 0 && d > 60 && abs(angd(t, PI / 2)) > 50 * DEG && riverDist(x, z) > 45 && woodAt(x, z) < 0.6 && fbm(x / 170 + 4, z / 170 + 8, 3) + 0.25 * (1 - sstep(500, 900, r)) > 0.4;
    parcels.set(key, p = { kind: farm ? PKIND[floor(h2(s * 17 + 3, b * 7 + 1) * 10)] : 0, id, x, z, farm });
  }
  return p;
};
const ISLES = [[-3900, 1150, 620, 95], [-4700, -900, 480, 70], [-3000, 2700, 380, 50], [3600, 2500, 700, 110], [900, 4700, 560, 80], [4800, -200, 520, 85]];
// mountain waterfalls beside the river's: the x of the north-south line each is searched along (city.js)
const FALL_X = [-430, 760];

// camera: review shots and the scripted fly-through
// position + look-at; keys 1-6
const POSES=[
  [-3,18.4,539, 0,23,275],
  [-26,21,251, 0,19,176],
  [291,27,88, 244,13,37],
  [-276,8.4,1, -274,9.1,-32],
  [-90,75,-272, 0,46,-37],
  [-235,710,850, 0,32,0]
];
const COURT_VIEW=[-134,104,181, 1,42,-14];
const FLY = new Float32Array([
  8,15,660, 0,15,188,  0,26,520, 0,17,188,  -8,28,401, 0,17,188,
  -12,24,290, 0,18,169,  0,15,242, 0,16,160,  0,14,207, 0,15,128,
  0,14,166, 0,15,50,  0,22,125, 0,45,-25,  0,31,81, 0,54,-38,
  -12,46,39, 0,55,-40,  -49,60,16, 0,56,-42,  -80,77,-32, 0,61,-55,
  -64,78,-108, 0,67,-54,  18,75,-143, 0,54,-54,  102,46,-108, 160,20,-48,
  185,38,-50, 249,14,23,  227,27,1, 250,14,46,  263,25,62, 232,12,103,
  304,33,140, 186,17,165,  282,73,215, 75,15,138,  221,126,270, 0,19,55,
  120,190,321, 0,14,9,  23,258,378, 0,12,4,  -80,330,414, 0,11,0,
  -170,399,458, 0,10,0
]);
