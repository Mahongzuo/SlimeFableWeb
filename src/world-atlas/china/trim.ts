import type { Workshop } from './street';

// Procedural inlaid floors. Wear and contact shade share the top face, never a second plane.
export function floor(q: Workshop, wood: string, accent: string) {
  const { T, i } = q.art,
    j = q.j;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 576;
  const g = canvas.getContext('2d')!,
    plank = [4, 5, 6].includes(i) || j === 1;
  g.fillStyle = plank ? '#553e31' : '#7a7265';
  g.fillRect(0, 0, 768, 576);
  const w = plank ? 154 : 48,
    h = plank ? 18 : 48;
  for (let y = 0; y < 576; y += h)
    for (let x = plank && (y / h) % 2 ? -77 : 0; x < 768; x += w) {
      g.fillStyle = plank ? '#bb8252' : i === 0 ? '#b0a69a' : i === 7 ? '#a6bfbd' : '#cbaf8a';
      g.fillRect(x + 1, y + 1, w - 1, h - 1);
      g.fillStyle = 'rgba(52,31,23,' + (0.06 + 0.05 * Math.cos(y + x * 3)) + ')';
      g.fillRect(x, y, w, h);
      g.fillStyle = '#fff3d351';
      g.fillRect(x + 1, y + 1, w - 1, 1);
      if (i === 2 && !plank) {
        g.fillStyle = accent;
        g.beginPath();
        g.moveTo(x, y + 5);
        g.lineTo(x + 5, y);
        g.lineTo(x, y - 5);
        g.lineTo(x - 5, y);
        g.fill();
      }
    }
  for (let k = 0; k < 4500; k++) {
    g.fillStyle = k % 2 ? '#2d241414' : '#ffffed1a';
    g.fillRect(384 + 383 * Math.sin(k * 13), 288 + 287 * Math.cos(k * 0.45), plank ? 11 : 2, 1);
  }
  for (const side of [-1, 1]) {
    const shade = g.createRadialGradient(384 + side * 158, 294, 25, 384 + side * 158, 294, 205);
    shade.addColorStop(0, '#2a1414aa');
    shade.addColorStop(1, '#2a141400');
    g.fillStyle = shade;
    g.fillRect(0, 0, 768, 576);
  }
  g.strokeStyle = wood;
  g.lineWidth = 6;
  g.strokeRect(8, 8, 752, 560);
  g.strokeRect(299, 58, 170, 460);
  g.strokeStyle = '#e6b762';
  g.lineWidth = 2;
  g.strokeRect(304, 63, 160, 450);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  const floor = new T.Mesh(new T.PlaneGeometry(15, 11), new T.MeshStandardMaterial({ map: tex, roughness: 0.85 }));
  floor.rotation.x = -Math.PI / 2;
  q.root.add(floor);
  q.solid(0, -0.19, 0, 15, 0.22, 11, '#837970', 'base');
  q.art.boxes[q.art.boxes.length - 1].max[1] = q.at[1];
  for (let f of [-1, 1]) {
    q.part('box', 0, -0.04, 5.46 * f, 15, 0.08, 0.08, wood);
    q.part('box', 7.46 * f, -0.04, 0, 0.08, 0.08, 10.84, wood);
  }
  // Suppress only the original thin blades beneath each surveyed building.
  const { t } = q.art.home,
    { c, s } = t.stage.world.ctx[i],
    size = 4480 / 4096,
    [x, , z] = q.at,
    mask = t.stage.world.terrain.grass;
  if (mask) {
    const cx = c * x + s * z,
      cz = -s * x + c * z;
    for (let a = -11; a <= 11; a++)
      for (let b = -11; b <= 11; b++) {
        const u = Math.round(cx / size + 2047.5) + a,
          v = Math.round(cz / size + 2047.5) + b,
          dx = (u - 2047.5) * size - cx,
          dz = (v - 2047.5) * size - cz;
        if (Math.abs(c * dx - s * dz) < 8.1 && Math.abs(s * dx + c * dz) < 6.1) mask[u + 4096 * v] = 0;
      }
    t.stage.G.uGrassMask.value.needsUpdate = true;
  }
}
export function speciality(q: Workshop, wood: string, gold: string, tile: string, plaster: string, accent: string) {
  const { i } = q.art,
    j = q.j,
    b = q.part.bind(q, 'box'),
    pot = q.part.bind(q, 'pot'),
    round = q.part.bind(q, 'round'),
    ivory = '#f8e4b4';
  const rail = (x, y, z, length, col) => {
    b(x, y, z, length, 0.13, 0.16, col);
    for (let k = 0; k <= 10; k++) b(x - length / 2 + (k * length) / 10, y - 0.45, z, 0.08, 0.87, 0.095, col);
  };
  // Three distinct programmes on each block: storefront, working loggia and rooftop atelier.
  if (j === 1 || i === 6) {
    for (let f of [-1, 1]) {
      b(f * 4.6, 5.52, -1.5, 0.22, 3, 0.23, wood);
      b(f * 4.6, 5.54, 2.9, 0.22, 3, 0.23, wood);
      rail(f * 3, 5.01, 3.72, 3, wood);
    }
    for (let u of [-3, -1, 1, 3]) {
      b(u, 5.64, -3.47, 1.97, 3.2, 0.18, plaster);
      b(u, 5.72, -3.34, 1.38, 1.72, 0.095, tile);
      for (let k = -2; k <= 2; k++) b(u + k * 0.31, 5.72, -3.26, 0.045, 1.72, 0.06, gold);
      b(u, 5.92, -3.22, 1.38, 0.08, 0.05, gold);
    }
    for (let f of [-1, 1]) b(f * 2.44, 6.98, 1.83, 4.87, 0.18, 3.36, tile, -0.13);
    for (let n = 0; n < 17; n++) b(-4.8 + n * 0.6, 6.75, 3.51, 0.59, 0.44, 0.09, n % 2 ? accent : ivory);
  }
  if (i === 0) {
    // Grey courtyard wings, screen wall, lattice pigeon cages and a fan of bamboo spars.
    for (let n = 0; n < 18; n++) {
      b(-6.97, 0.1 + n * 0.19, -0.3, 0.26, 0.186, 8.75, n % 3 ? '#756d65' : '#696662');
      for (let k = 0; k < 10; k++)
        b(-6.82, 0.1 + n * 0.19, k * 0.83 - 4.34 + (n % 2) * 0.4, 0.039, 0.183, 0.81, k % 2 ? '#807970' : '#77726f');
    }
    b(-6.94, 3.54, -0.31, 0.7, 0.23, 9.1, tile);
    for (let u of [-1, 1]) {
      const x = u * 3.38;
      for (let n = -4; n <= 4; n++) {
        b(x + n * 0.15, 4.79, -1.94, 0.034, 1.1, 1, wood);
        b(x + n * 0.15, 4.79, -1.415, 0.027, 1.1, 0.04, gold);
      }
      for (let y of [4.24, 5.35]) b(x, y, -1.96, 1.48, 0.11, 1.19, wood);
    }
    for (let n = -4; n <= 4; n++) b(-3.5 + n * 0.12, 1.94, 1.32, 0.025, 1.99, 0.043, gold, 0, 0, -n * 0.094);
    if (j === 0)
      for (let k = 0; k < 3; k++) {
        const x = -3.64 + 3.64 * k;
        b(x, 5.29, -1.17, 1.07, 1.07, 0.078, k === 1 ? '#e45039' : '#397586', 0, 0, 0.785);
        b(x, 5.11, -1.1, 0.046, 1.72, 0.045, gold);
        b(x, 5.3, -1.095, 1.44, 0.038, 0.04, gold);
      }
  }
  if (i === 1) {
    // Fluted sandstone piers, stepped parapet and a railway clock.
    for (let x of [-4.95, -1.64, 1.64, 4.95]) {
      b(x, 2, 4.08, 0.45, 4, 0.42, plaster);
      for (let k = -1; k <= 1; k++) b(x + k * 0.12, 2, 4.32, 0.047, 3.28, 0.07, '#997a55');
      for (let y of [0.28, 3.78]) b(x, y, 4.1, 0.7, 0.29, 0.63, ivory);
    }
    for (let n = 0; n < 4; n++) b(0, 4.2 + n * 0.22, 3.87, 10.3 - n * 2.25, 0.22, 0.34, plaster);
    pot(0, 4.97, 4.02, 1.66, 0.24, 1.66, wood, Math.PI / 2);
    pot(0, 4.97, 4.17, 1.45, 0.12, 1.45, ivory, Math.PI / 2);
    for (let n = 0; n < 12; n++)
      b(
        0.59 * Math.sin(n * 0.5236),
        4.97 + 0.59 * Math.cos(n * 0.5236),
        4.25,
        0.045,
        0.13,
        0.047,
        wood,
        0,
        0,
        -n * 0.5236,
      );
    b(0, 5.18, 4.27, 0.045, 0.46, 0.024, wood);
    b(0.16, 4.9, 4.28, 0.34, 0.045, 0.034, wood, 0, 0, -0.4);
    for (let n = 0; n < 9; n++) {
      b(-3.19, 1.02 + n * 0.065, 1.44, 0.81, 0.059, 0.63, n % 3 ? '#e6d4ac' : '#716052', 0, n * 0.03);
    }
  }
  if (i === 2) {
    for (let x of [-3.24, 3.24]) {
      for (let k = 0; k < 6; k++) {
        const y = 1.02 + k * 0.167;
        pot(x, y, -0.03, 1, 0.16, 1, '#ca8a45');
        pot(x, y + 0.065, -0.03, 1.04, 0.037, 1.04, '#f9cd7c');
      }
      for (let n = 0; n < 8; n++)
        for (let m = 0; m < 2; m++)
          b(
            x + (n - 3.5) * 0.31,
            1.57 + m * 0.4,
            3.83,
            0.24,
            0.32,
            0.035,
            [accent, '#c75435', gold, '#488380'][(m + n) % 4],
          );
    }
    for (let n = 0; n < 4; n++) {
      const a = (n * Math.PI) / 2;
      b(0.68 * Math.cos(a), 3.14, 0.68 * Math.sin(a), 1.22, 0.059, 0.24, wood, 0, -a);
    }
    pot(0, 3.44, 0, 0.18, 0.63, 0.18, gold);
    for (let n = 0; n < 12; n++) {
      const x = -6.39 + 0.31 * (n % 3),
        z = 2.05 + Math.floor(n / 3) * 0.59;
      pot(x, 0.56, z, 0.35, 1.12, 0.35, wood);
      for (let m = 0; m < 6; m++)
        round(
          x + 0.17 * Math.cos(m),
          1.29 + 0.11 * Math.sin(m * 3),
          z + 0.14 * Math.sin(m),
          0.24,
          0.26,
          0.25,
          ['#de5239', '#eda91e', '#d07f95'][n % 3],
        );
    }
  }
  if (i === 3 || i === 4 || i === 5) {
    for (let side of [-1, 1]) {
      const x = side * 3.34;
      if (i !== 3) q.part('wheel', x, 1.79, 3.91, 1.72, 1.72, 1.72, accent);
      for (let k = 0; k < 5; k++) {
        const z = k * 0.74 - 1.6;
        if (i === 3) {
          round(x, 2.23, z, 0.58, 0.78, 0.58, k % 2 ? '#de4024' : '#f99b38', 0, 0, 0, q.lamps);
          b(x, 2.98, z, 0.036, 1.58, 0.032, gold);
          b(x, 1.76, z, 0.046, 0.34, 0.047, wood);
        } else if (i === 4)
          for (let n = 0; n < 4; n++)
            b(x, 1 + n * 0.09, z, 1.1, 0.081, 0.61, [tile, wood, accent, ivory][n], 0, 0.13 * n);
        else {
          pot(x, 1.24, z, 0.49, 0.58, 0.49, accent);
          pot(x, 1.56, z, 0.54, 0.075, 0.54, gold);
          b(x, 1.28, z + 0.239, 0.23, 0.27, 0.04, ivory);
        }
      }
    }
    if (i === 3)
      for (let n = 0; n < 11; n++) {
        const x = n * 0.89 - 4.45,
          y = 6.58 + 0.042 * (n - 5) ** 2;
        round(x, y, 3.8, 0.47, 0.57, 0.47, n % 2 ? gold : '#f03520', 0, 0, 0, q.lamps);
        b(x, y - 0.42, 3.8, 0.034, 0.42, 0.04, gold);
        b(x, y + 0.36, 3.8, 0.99, 0.027, 0.036, wood, 0, 0, 0.084 * (n - 5));
      }
    if (i === 5 || i === 4) {
      for (let x of [-6.9, 6.9]) {
        b(x, 1.42, -4.13, 0.16, 2.84, 0.16, wood);
        b(x, 1.42, 4.19, 0.16, 2.84, 0.16, wood);
        for (let k = 0; k < 8; k++) b(x, 2.8, -3.76 + k * 1.08, 0.97, 0.18, 1.07, k % 2 ? accent : tile);
      }
    }
  }
  if (i === 6) {
    for (const x of [-4.65, 4.65]) {
      b(x, 3.75, 4.31, 0.14, 7.5, 0.16, wood);
      for (let n = 0; n < 6; n++) round(x, 1.11 + 0.98 * n, 4.52, 0.45, 0.63, 0.45, '#fa5725', 0, 0, 0, q.lamps);
      for (let n = 0; n < 5; n++) b(x + 0.29, 3.61, 3.5 - 0.24 * n, 0.055, 6.88, 0.055, '#995938');
    }
    for (let n = 0; n < 12; n++) {
      const a = (n * Math.PI) / 6;
      round(-3.2 + 0.38 * Math.cos(a), 1.47, 0.38 * Math.sin(a), 0.18, 0.16, 0.21, n % 2 ? '#d73822' : '#74a63a');
    }
  }
  if (i === 7) {
    for (let n = 0; n < 17; n++) {
      const x = -4.8 + n * 0.6,
        y = 5.34 + 1.17 * Math.cos(n * 0.28);
      b(x, y, 3.95, 0.12, 0.24, 3.18, ivory, -0.18);
      b(x, y - 0.18, 5.47, 0.14, 0.12, 0.12, '#58ddd8', 0, 0, 0, q.lamps);
      b(x, (y + 3.91) * 0.5, 2.59, 0.08, y - 3.83, 0.08, '#879b9c');
    }
    for (let n = 0; n < 20; n++) {
      const y = 0.15 + ((n * 7) % 13) * 0.082;
      b(
        -3.23 + 0.42 * (n % 3),
        0.91 + y * 0.5,
        -1.55 + Math.floor(n / 3) * 0.41,
        0.31,
        y,
        0.34,
        n % 2 ? accent : ivory,
      );
    }
  }
}
