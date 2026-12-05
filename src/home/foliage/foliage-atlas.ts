import * as THREE from 'three';

export interface FoliageAtlasBundle {
  map: THREE.Texture;
}

let cachedAtlas: FoliageAtlasBundle | null = null;

function makeRng(seed: number) {
  let s = seed | 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) | 0;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Generates a 1024x1024 procedural foliage alpha-cutout atlas:
 * - Q0 [0..0.5, 0.5..1]: Broadleaf tree sprig clusters
 * - Q1 [0.5..1, 0.5..1]: Pine needle bough fans
 * - Q2 [0..0.5, 0..0.5]: Graceful Jiangnan bamboo leaf fronds
 * - Q3 [0.5..1, 0..0.5]: Weeping willow withes hanging from the top edge
 *
 * Uses alpha-bleed dilation (green RGB painted into transparent texels) so mipmaps never get dark halos.
 */
export function getFoliageAtlas(): FoliageAtlasBundle {
  if (cachedAtlas) return cachedAtlas;

  if (typeof document === 'undefined') {
    const tex = new THREE.DataTexture(new Uint8Array([140, 185, 110, 255]), 1, 1, THREE.RGBAFormat);
    tex.needsUpdate = true;
    cachedAtlas = {map: tex};
    return cachedAtlas;
  }

  const S = 1024;
  const H = S / 2;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, S, S);

  const rand = makeRng(20261126);

  // Helper: draw one pointed botanical leaf
  const drawLeaf = (cx: number, cy: number, len: number, wid: number, angle: number, col: string, vein: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.28, -wid, len * 0.72, -wid * 0.78, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.78, len * 0.28, wid, 0, 0);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = vein;
    ctx.lineWidth = Math.max(1.2, wid * 0.14);
    ctx.beginPath();
    ctx.moveTo(len * 0.08, 0);
    ctx.lineTo(len * 0.86, 0);
    ctx.stroke();
    ctx.restore();
  };

  // --- Quadrant 0 (Top-Left in canvas => UV x:[0..0.5], y:[0.5..1]): Broadleaf Canopy Cluster ---
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, H, H);
  ctx.clip();
  // Soft woody twig skeleton
  ctx.strokeStyle = '#5c4b36';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(H * 0.5, H * 0.92);
  ctx.quadraticCurveTo(H * 0.48, H * 0.55, H * 0.5, H * 0.16);
  ctx.stroke();
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.35;
    const rad = Math.pow(rand(), 0.62) * H * 0.34;
    const lx = H * 0.5 + Math.cos(a) * rad;
    const ly = H * 0.5 + Math.sin(a) * rad;
    const len = 64 + rand() * 48;
    const wid = 29 + rand() * 15;
    const luma = 0.81 + (rad / (H * 0.36)) * 0.23 + (rand() - 0.5) * 0.08;
    const r = Math.min(255, Math.round(138 * luma));
    const g = Math.min(255, Math.round(188 * luma));
    const b = Math.min(255, Math.round(112 * luma));
    drawLeaf(lx, ly, len, wid, a + (rand() - 0.5) * 0.5, `rgb(${r},${g},${b})`, `rgba(${Math.min(255, r + 26)},${Math.min(255, g + 26)},${Math.min(255, b + 14)},0.55)`);
  }
  ctx.restore();

  // --- Quadrant 1 (Top-Right in canvas => UV x:[0.5..1], y:[0.5..1]): Pine Needle Boughs ---
  ctx.save();
  ctx.translate(H, 0);
  ctx.beginPath();
  ctx.rect(0, 0, H, H);
  ctx.clip();
  ctx.strokeStyle = '#554130';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(H * 0.5, H * 0.94);
  ctx.lineTo(H * 0.5, H * 0.18);
  ctx.stroke();
  for (let bough = 0; bough < 11; bough++) {
    const t = bough / 10;
    const bx = H * 0.5 + (rand() - 0.5) * 24;
    const by = H * (0.82 - t * 0.64);
    for (const side of [-1, 1]) {
      const baseAng = side * (0.35 + (1 - t) * 0.55) - Math.PI * 0.5;
      const spread = 120 * (0.55 + (1 - t) * 0.55);
      const ex = bx + Math.cos(baseAng) * spread;
      const ey = by + Math.sin(baseAng) * spread;
      ctx.strokeStyle = '#5f4935';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      for (let n = 0; n < 34; n++) {
        const nt = n / 33;
        const nx = bx + (ex - bx) * nt;
        const ny = by + (ey - by) * nt;
        const nAng = baseAng + (rand() - 0.5) * 1.45;
        const nLen = 28 + rand() * 32;
        const shade = 0.72 + nt * 0.34 + (rand() - 0.5) * 0.12;
        ctx.strokeStyle = `rgb(${Math.round(92 * shade)},${Math.round(145 * shade)},${Math.round(104 * shade)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(nx, ny);
        ctx.lineTo(nx + Math.cos(nAng) * nLen, ny + Math.sin(nAng) * nLen);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // --- Quadrant 2 (Bottom-Left in canvas => UV x:[0..0.5], y:[0..0.5]): Bamboo Leaf Fronds ---
  ctx.save();
  ctx.translate(0, H);
  ctx.beginPath();
  ctx.rect(0, 0, H, H);
  ctx.clip();
  ctx.strokeStyle = '#6c7c46';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(H * 0.08, H * 0.25);
  ctx.quadraticCurveTo(H * 0.45, H * 0.28, H * 0.88, H * 0.62);
  ctx.stroke();
  for (let cluster = 0; cluster < 9; cluster++) {
    const t = 0.08 + (cluster / 8) * 0.79;
    const cx = H * (0.08 + t * .74 + .06*t*t);
    const cy = H * (0.25 + .06*t + .31*t*t);
    const leavesInFan = 3 + Math.floor(rand() * 2);
    for (let k = 0; k < leavesInFan; k++) {
      const fanAng = .36 + .36*t + (cluster%2 ? -.43 : .45) + (k/(leavesInFan-1)-.5)*1.03 + (rand()-.5)*.23;
      const len = (81 + rand() * 62)*(1-.32*t);
      const wid = 9 + rand() * 6;
      const sh = 0.76 + (1 - Math.abs(k / leavesInFan - 0.5)) * 0.28 + (rand() - 0.5) * 0.12;
      drawLeaf(
        cx,
        cy,
        len,
        wid,
        fanAng,
        `rgb(${Math.round(116 * sh)},${Math.round(157 * sh)},${Math.round(125 * sh)})`,
        `rgba(${Math.round(170 * sh)},${Math.round(212 * sh)},${Math.round(128 * sh)},0.65)`,
      );
    }
  }
  ctx.restore();

  // --- Quadrant 3 (Bottom-Right in canvas => UV x:[0.5..1], y:[0..0.5]): Weeping willow withes ---
  ctx.save();
  ctx.translate(H, H);
  ctx.beginPath();
  ctx.rect(0, 0, H, H);
  ctx.clip();
  // Paint a joined crown with five uneven, tapering sprays. The broad
  // shoulders survive mip reduction; only the ends resolve into little leaves.
  for (let strand = 0; strand < 5; strand++) {
    const start = H * (.16 + .17 * strand);
    const top = [86,44,18,58,103][strand];
    const end = H * [.61, .84, .68, .87, .55][strand] - top;
    const sweep = (strand - 2) * 18;
    const at = (t: number) => start + sweep * t + 21 * Math.sin(t * 5 + strand);
    ctx.strokeStyle = '#537460';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(at(0), top);
    for (let i = 1; i <= 20; i++) ctx.lineTo(at(i / 20), top + end * i / 20);
    ctx.stroke();
    for (let i = 0; i < 22; i++) {
      const t = i / 22, y = top + t * end;
      const breadth = 1 - t * .76;
      const light = .84 + .13 * Math.cos(strand * 2.4 + t * 5) + .09 * rand();
      for (const side of [-1, 1]) {
        if(t>.48 && rand()<.15)continue;
        const angle = Math.PI / 2 - side * (.26 + breadth * (.38 + rand() * .48));
        const len = (68 + rand() * 45) * (.44 + .56 * breadth);
        const tone = light + (side > 0 ? .04 : -.04);
        const rgb = (r: number, g: number, b: number) =>
          'rgb(' + [r,g,b].map(v => Math.round(v * tone)).join(',') + ')';
        drawLeaf(at(t), y + rand() * 9, len, 5 + 11 * breadth, angle,
          rgb(119 + 26*t, 163 + 18*t, 112), rgb(142 + 22*t, 181 + 15*t, 120));
      }
    }
  }
  ctx.restore();

  // RGB color dilation into alpha==0 pixels to prevent black mipmap fringes
  const img = ctx.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 8) {
      d[i] = 112;
      d[i + 1] = 158;
      d[i + 2] = 92;
    }
  }
  ctx.putImageData(img, 0, 0);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  cachedAtlas = {map};
  return cachedAtlas;
}
