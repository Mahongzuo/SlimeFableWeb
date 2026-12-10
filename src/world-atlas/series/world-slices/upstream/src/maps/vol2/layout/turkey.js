// Turkey: Sculpted Cappadocia Rose & Love Valley tuff canyons, Uchisar promontory,
// amphitheatre-cascading Pamukkale travertine terraces, Anatolian stone town & Ottoman Mosque platform.
import { sat, clamp, smooth, lerp, noise2, fbm, ridged, Line, ellSD, boxSD } from '../../../lib/math.js';
import { paint } from '../../../layout/common.js';

// 0 steppeGrass, 1 tuff, 2 travertineWhite, 3 redEarth, 4 dustTrack, 5 stonePave, 6 scree, 7 asphalt
export const TR = { grass: 0, tuff: 1, trav: 2, red: 3, dust: 4, pave: 5, scree: 6, road: 7 };

export const VALLEY = { x: 1680, z: -140 };
export const PAMUKKALE = { x: 1520, z: 325, rx: 195, rz: 155 };
export const MOSQUE = { x: 1080, z: 35 };
export const TOWN = { x0: 840, x1: 1240, z0: -180, z1: 185 };
export const UCHISAR = { x: 1790, z: -108, r: 62 };

export const VALLEY_TRACK = new Line([
  [540, -20], [780, -45], [1020, -55], [1260, -90], [1500, -145], [1760, -195], [1980, -140],
], { step: 5, reach: 65 });

// Secondary sinuous canyon (Love Valley) carving north of Rose Valley for stratified badland ridges
const LOVE_VALLEY = new Line([
  [1340, -295], [1520, -335], [1705, -310], [1890, -345], [2045, -305],
], { step: 8, reach: 70 });

// Broad rounded tuff cone bases beneath fairy chimney clusters (all clear of VALLEY_TRACK;
// index 3 at [1790, -108] forms the monumental promontory beneath Uchisar Rock Citadel).
export const CHIMNEY_BASES = [
  [1510, -242, 44, 46], [1605, -268, 48, 54], [1710, -272, 46, 52], [1790, -108, 62, 46],
  [1880, -248, 56, 64], [1925, -42, 52, 56], [1645, -48, 46, 48], [1755, 34, 48, 50],
  [1460, -358, 48, 52], [1860, -395, 56, 62], [2020, -220, 58, 66], [1555, -88, 40, 42],
  [1420, -228, 42, 44], [1695, -372, 48, 52],
];

// Analytic 18-step curved crescent amphitheatre for Pamukkale (shared by terrain & travertine pools)
export const PAMUKKALE_APEX = { x: 1346, z: 178 };
export function pamukkaleStep(x, z) {
  const dx = x - PAMUKKALE_APEX.x;
  const dz = z - PAMUKKALE_APEX.z;
  const rad = Math.hypot(dx * 0.90, dz * 1.10);
  const ang = Math.atan2(dz, dx);
  const lobe =
    Math.sin(ang * 5.0 + 0.55) * 14.0 +
    Math.sin(ang * 11.0 - 1.15) * 5.2 +
    noise2(x * 0.013 + 3.1, z * 0.013 - 1.7) * 9.5;
  const u = clamp((rad + lobe - 44) / 298, 0, 1);
  const steps = 18;
  const s = u * steps;
  const idx = Math.min(steps - 1, Math.floor(s));
  const frac = s - idx;
  const stepped = (idx + smooth(0.76, 0.97, frac)) / steps;
  const terraceH = lerp(58, 14, stepped);
  return { u, idx, frac, terraceH, ang, rad };
}

export function turkeyTerrain(x, z, o) {
  const m = o.m;
  m.fill(0);
  m[TR.grass] = 1;
  o.g = 0.52;

  // Undulating Anatolian plateau
  const wave = fbm(x * 0.0046, z * 0.0046, 4) * 32 + ridged(x * 0.009 + 2, z * 0.009 - 3, 3) * 16;
  let h = 18 + wave * smooth(80, 380, x);

  // Sculpted Cappadocia Rose Valley & Love Valley canyons and stratified pink-apricot-cream badland mesas
  const capMask = smooth(1180, 1440, x) * (1 - smooth(150, 290, z) * 0.65);
  if (capMask > 0.01) {
    // Domain-warped wind-eroded tuff fins & stratified sedimentary mesas
    const wx = x + fbm(x * 0.0062, z * 0.0062, 2) * 34;
    const wz = z + fbm(x * 0.0062 + 7.1, z * 0.0062 - 4.3, 2) * 34;
    const erode = ridged(wx * 0.0098 + 1.4, wz * 0.0098 - 2.2, 4) * 48 + fbm(wx * 0.0052, wz * 0.0052, 3) * 14;
    const stepSize = 8.4;
    const shifted = Math.max(0, erode + 16);
    const sIdx = Math.floor(shifted / stepSize);
    const sFrac = (shifted - sIdx * stepSize) / stepSize;
    let capH = 17 + sIdx * 6.4 + smooth(0.56, 0.94, sFrac) * 6.4;

    // Carve sinuous Rose Valley canyon along VALLEY_TRACK
    const roseD = VALLEY_TRACK.near(x, z).d;
    const roseFloor = 22 + noise2(x * 0.01, z * 0.01) * 2.2;
    if (roseD < 62) {
      const cut = smooth(62, 18, roseD);
      capH = lerp(capH, roseFloor, cut * 0.92);
    }
    // Carve winding Love Valley canyon to the north
    const loveD = LOVE_VALLEY.near(x, z).d;
    const loveFloor = 23 + noise2(x * 0.011 + 4, z * 0.011) * 2.5;
    if (loveD < 56) {
      const cut = smooth(56, 16, loveD);
      capH = lerp(capH, loveFloor, cut * 0.88);
    }

    h = lerp(h, capH, capMask * 0.88);
    paint(o, TR.tuff, capMask * 0.90);

    // Pink-apricot-cream sedimentary strata banding on the eroded canyon mesas
    const strataWave = Math.sin(h * 0.44 + noise2(x * 0.014, z * 0.014) * 2.4) * 0.5 + 0.5;
    const roseBand = smooth(0.28, 0.78, strataWave) * smooth(24, 38, h);
    paint(o, TR.red, capMask * roseBand * 0.44);

    // Light scree apron along canyon cliff toes
    const toe = smooth(19, 25, h) * smooth(34, 26, h);
    paint(o, TR.scree, capMask * toe * 0.22);
    o.g *= 1 - capMask * 0.82;
  }

  // Smooth-topped tuff cone bases beneath fairy chimney clusters & Uchisar citadel
  // (broad flat-crowned mounds guarantee distant terrain LOD never drops beneath chimney bases)
  for (const [cx, cz, cr, ch] of CHIMNEY_BASES) {
    const d = Math.hypot(x - cx, z - cz);
    if (d < cr * 1.45) {
      const u = sat(d / cr);
      const dome = Math.pow(smooth(1.0, 0.16, u), 0.78);
      h = Math.max(h, 17 + ch * dome);
      const tPaint = smooth(cr * 1.38, cr * 0.28, d);
      paint(o, TR.tuff, tPaint * 0.94);
      // Warm rose-apricot mineral banding around the cone flanks
      const band = smooth(0.35, 0.8, Math.sin(h * 0.48 + cx * 0.05) * 0.5 + 0.5) * smooth(0.15, 0.65, u);
      paint(o, TR.red, tPaint * band * 0.26);
      o.g *= 1 - smooth(cr * 1.25, cr * 0.35, d);
    }
  }

  // Pamukkale graceful broad amphitheatre-shaped white travertine cascade (H = 58 m -> 14 m, 18 crescent terraces)
  const pd = ellSD(x, z, PAMUKKALE.x, PAMUKKALE.z, PAMUKKALE.rx, PAMUKKALE.rz);
  if (pd < 48) {
    const w = smooth(48, -14, pd);
    const pt = pamukkaleStep(x, z);
    h = lerp(h, pt.terraceH, w);
    paint(o, TR.trav, w * 0.99);
    o.g *= 1 - w;
  }

  // Warm reddish Anatolian earth toward inner wedge
  if (x < 960) {
    const rw = smooth(960, 620, x);
    paint(o, TR.red, rw * 0.42);
  }

  // Anatolian Stone Town, Grand Bazaar & Ottoman Imperial Mosque platform
  const td = boxSD(x, z, (TOWN.x0 + TOWN.x1) / 2, (TOWN.z0 + TOWN.z1) / 2, (TOWN.x1 - TOWN.x0) / 2, (TOWN.z1 - TOWN.z0) / 2, 24);
  if (td < 34) {
    const w = smooth(34, 0, td);
    h = lerp(h, 24, w);
    if (td < 0) {
      paint(o, TR.pave, 0.82 * smooth(0, -10, td));
      o.g *= 0.14;
    }
  }

  // Smooth grading & surface along the Cappadocia valley trail
  const rd = VALLEY_TRACK.near(x, z);
  if (rd.d < 12) {
    const inTown = x > TOWN.x0 - 8 && x < TOWN.x1 + 8 && z > TOWN.z0 && z < TOWN.z1;
    if (!inTown && rd.d < 10) {
      // Gently flatten the track bed so vehicles & horses glide cleanly
      const gW = smooth(10, 3.5, rd.d);
      const trackH = 22.5 + smooth(1200, 1980, x) * 1.8;
      h = lerp(h, Math.min(h, trackH + 3.5), gW * 0.55);
    }
    if (rd.d < 6.2) {
      const a = smooth(6.2, 2.4, rd.d);
      paint(o, inTown ? TR.pave : TR.dust, a * 0.92);
      o.g *= 1 - a;
    }
  }

  o.h = h;
}
