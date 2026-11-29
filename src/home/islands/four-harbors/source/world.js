// the world: which meshes exist and where every instance stands
const K = { SOLID: 0, LEAF: 1, CRYSTAL: 2, GLASS: 3, WATER: 4, CASCADE: 5 };
// flags: not in the camera cascade / mirror / any shadow map / baked shadows (moving things); never culled; drawn
// last (ground); thin crystal, drawn after the solid crystals so they show through
const NO_NEAR = 1, NO_MIRROR = 2, NO_SHADOW = 4, NO_BAKE = 8, ALWAYS = 16, DRAW_LAST = 32, THIN = 64;
const Q0 = [0, 0, 0, 1];
const rgb = (r, g, b, a = 1) => (round(clamp(a, 0, 1) * 255) << 24 | round(clamp(b, 0, 1) * 255) << 16 | round(clamp(g, 0, 1) * 255) << 8 | round(clamp(r, 0, 1) * 255)) >>> 0;

function buildWorld() {
  const meshes = [], types = [];
  let IB = new ArrayBuffer(48 << 14), IF = new Float32Array(IB), IU = new Uint32Array(IB), nI = 0;
  // up to four LODs switched at d01, d12, d23, gone beyond dmax; thin > 0: distance where instances start thinning out
  const type = (lods, kind, d01 = 1e9, d12 = 1e9, dmax = 1e9, thin = 0, flags = 0, d23 = 1e9) => { types.push({ lods: lods.map((m) => meshes.push(m) - 1), kind, d: [d01, d12, dmax, thin], d23, flags, n: 0 }); return types.length - 1; };
  const put = (ty, x, y, z, s = 1, q = Q0, tint = 0xffffffff, sy = 1) => {
    if ((nI + 1) * 48 > IB.byteLength) { const n = new ArrayBuffer(IB.byteLength * 2); new Uint8Array(n).set(new Uint8Array(IB)); IB = n; IF = new Float32Array(n); IU = new Uint32Array(n); }
    const o = nI++ * 12; IF[o] = x; IF[o + 1] = y; IF[o + 2] = z; IF[o + 3] = s; IF[o + 4] = q[0]; IF[o + 5] = q[1]; IF[o + 6] = q[2]; IF[o + 7] = q[3];
    IU[o + 8] = tint; IU[o + 9] = ty; IF[o + 10] = types[ty].flags & ALWAYS ? 1e6 : meshes[types[ty].lods[0]].rad * s * max(1, sy); IF[o + 11] = sy; types[ty].n++;
  };
  // ground masks, 1 m/texel over +-1024 m. City: r paved, g planting bed, b worn path. Farmed shelf: r track, g wide-row
  // crop, b parcel verge, a tilled field; LANDMAP there: crop colour (sqrt) and in alpha the earth between rows.
  // CROP per parcel kind: colour, earth between rows, wide rows.
  const MAP = new Uint8Array(2048 * 2048 * 4), LANDMAP = new Uint8Array(2048 * 2048 * 4);
  for(let z=-540;z<=540;z++)for(let x=-540;x<=540;x++){
    if(cityPaved(x,z))MAP[((z+1024)*2048+x+1024)*4]=255;
  }
  const court=courtGround();
  put(type([court.ground],K.SOLID,1e9,1e9,1e9,0,DRAW_LAST),0,0,0);
  put(type([court.water],K.WATER),0,0,0);
  const land = meshTerrain();
  // Medium/Low: three LODs per chunk, distances in LODK units. LOD distance is measured from the sphere's edge less half
  // its radius, so chunks count as twice their size: the one under the camera must be finest (collision follows it).
  for (const ch of land.chunks) { put(type(ch.lods, K.SOLID, QL(1e9, 650, 500), QL(1e9, 1950, 1500), 1e9, 0, NO_NEAR | DRAW_LAST), ch.c[0], ch.c[1], ch.c[2]); if (LV) IF[(nI - 1) * 12 + 10] *= 2; }

  const district=buildDistricts(type,put,MAP);
  const vaneIndex=nI;
  put(type([windVane()],K.SOLID,1e9,1e9,1e9,0,NO_BAKE),0,COURT.floor+SHELL.spring+SHELL.height+1.26,0);
  put(type([meshSea()],K.WATER),0,0,0);
  populate({type,put,gH:land.heightAt,district});
  const ferryStart=nI;installHarborFerry(type,put);
  const avatarStart=nI,parts=surveyorMeshes().map(m=>type([m],K.SOLID,1e9,1e9,50,0,NO_BAKE));
  for(const slot of [0,1,1,2,2])put(parts[slot],0,-1000,0);
  return { meshes, types, avatarStart, ferryStart, vaneIndex, inst: IB.slice(0, nI * 48), nI, MAP, LANDMAP, ground: land.drawnAt, district };
}
