import * as T from 'three';
// Eight hinged paper screens share a single animated panoramic texture.
export function shadowLamp() {
  const group = new T.Group(),
    canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 256;
  const g = canvas.getContext('2d')!,
    tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = T.LinearFilter;
  const brass = new T.MeshStandardMaterial({ color: 0xbf803a }),
    wood = new T.MeshStandardMaterial({ color: 0x74301d });
  const paper = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1.28, 8, 1, true),
    new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide }),
  );
  group.add(paper);
  for (const k of [-1, 1]) {
    const cap = new T.Mesh(new T.CylinderGeometry(k > 0 ? 0.72 : 1.13, k > 0 ? 1.13 : 0.72, 0.25, 8), wood);
    cap.position.y = k * 0.78;
    group.add(cap);
    const rim = new T.Mesh(new T.CylinderGeometry(1.06, 1.06, 0.064, 8), brass);
    rim.position.y = k * 0.64;
    group.add(rim);
  }
  const pin = new T.Mesh(new T.CylinderGeometry(0.055, 0.055, 2.28, 8), brass);
  group.add(pin);
  // Split the light into eight faces. Each samples one eighth of the same live texture.
  const tassel = new T.Mesh(
    new T.CylinderGeometry(0.028, 0.064, 0.48, 8),
    new T.MeshBasicMaterial({ color: 0xd63526 }),
  );
  tassel.position.y = -1.35;
  group.add(tassel);
  const hardware = group.children.filter((x) => x !== paper);
  const panels = Array.from({ length: 8 }, (_, i) => {
    const geo = new T.PlaneGeometry(1, 1),
      uv = geo.getAttribute('uv');
    for (let v = 0; v < uv.count; v++) uv.setX(v, (i + uv.getX(v)) / 8);
    const panel = new T.Mesh(geo, paper.material);
    panel.visible = false;
    group.add(panel);
    return panel;
  });
  const box = (x, y, w, h) => g.fillRect(x, y, w, h);
  const dot = (x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const stroke = (...p: number[]) => {
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]);
    g.stroke();
  };
  let frame = -1;
  const update = (time: number, mask = 255, open = 0, dusk = 0) => {
    paper.material.color.setScalar(1 + dusk * 2.65);
    group.rotation.y = time * 0.33;
    const u = open * open * (3 - 2 * open);
    for (const [j, panel] of panels.entries()) {
      panel.visible = u > 0.01;
      if (!panel.visible) continue;
      const a = (j * Math.PI) / 4 + Math.PI / 8,
        r = 1.08 + u * 3.24;
      panel.position.set(
        r * Math.sin(a),
        u * (0.44 + 0.56 * Math.sin(time * 1.86 + j)),
        r * (1 - 0.42 * u) * Math.cos(a),
      );
      panel.scale.set(0.78 + u * 1.04, 1.28 + u * 0.43, 1);
      panel.rotation.y = a;
    }
    paper.visible = u < 0.01;
    for (const part of hardware) part.scale.setScalar(1 - 0.38 * u);
    if (frame === Math.floor(time * 9)) return;
    frame = Math.floor(time * 9);
    for (let i = 0; i < 8; i++) {
      g.save();
      g.translate(i * 256, 0);
      g.beginPath();
      g.rect(0, 0, 256, 256);
      g.clip();
      const sky = g.createRadialGradient(128, 119, 8, 128, 122, 171);
      sky.addColorStop(0, '#fff4ab');
      sky.addColorStop(1, '#ea7631');
      g.fillStyle = sky;
      box(0, 0, 256, 256);
      g.strokeStyle = '#87331a';
      g.lineWidth = 7;
      g.strokeRect(6, 6, 244, 244);
      g.fillStyle = '#7a2d1e';
      for (let k = 0; k < 11; k++) {
        box(11 + 22 * k, 14, 16, 6);
        box(11 + 22 * k, 235, 16, 6);
      }
      if (mask & (1 << i)) {
        const t = time * 2 + i,
          dy = 8 * Math.sin(t);
        g.lineWidth = 6;
        g.fillStyle = g.strokeStyle = '#4a1c21';
        stroke(10, 206, 246, 206);
        dot(55, 136, 12);
        dot(49, 124, 6);
        box(36, 149, 28, 43);
        box(24, 150, 13, 28);
        for (let k of [-1, 1]) {
          stroke(50, 188, 50 + k * 9, 205);
          stroke(51, 155, 81, 144 + dy);
        }
        g.translate(146 + 14 * Math.sin(t * 0.6), 136 + dy);
        if (i === 0) {
          stroke(-68, 6, 0, -50);
          g.rotate(0.7);
          box(-24, -58, 48, 48);
          stroke(0, -13, 11, 8, 2, 24);
        }
        if (i === 1 || i === 5) {
          stroke(-55, 5, -33, 27, 41, 27, 61, 0);
          box(-50, 3, 104, 16);
          if (i === 1) {
            box(-31, -29, 62, 31);
            box(-26, -52, 10, 23);
          } else for (let k = -1; k <= 1; k++) dot(k * 25, -8, 11);
        }
        if (i === 2) {
          for (let k = -1; k < 2; k++) {
            box(-40, k * 23, 80, 19);
            stroke(k * 23, -12, k * 23 - 5, -37, k * 23 + 5, -50);
          }
        }
        if (i === 3) {
          for (let k = -2; k <= 2; k++) {
            g.save();
            g.rotate(k * 0.57);
            box(-9, -54, 18, 56);
            dot(0, -50, 9);
            g.restore();
          }
        }
        if (i === 4) {
          g.rotate(dy / 30);
          stroke(-31, 3, -24, -30, -10, -43, 9, -43, 24, -30, 31, 3);
          box(-35, 1, 70, 9);
          dot(0, 16, 7);
          for (const f of [-1, 1]) stroke(f * 34, -39, f * 48, -24, f * 50, -7);
        }
        if (i === 6) {
          g.rotate(dy / 30);
          box(-4, -72, 8, 50);
          dot(0, -9, 29);
          box(-35, 5, 70, 8);
          box(-4, 10, 8, 28);
          dot(0, 35, 7);
        }
        if (i === 7) {
          dot(8, -50, 13);
          stroke(9, -40, -3, 1);
          for (let k of [-1, 1]) {
            stroke(-3, 0, k * dy * 3, 23, k * dy * 4 - 16, 47);
            stroke(6, -32, k * dy * 3, -14, k * dy * 4, -28);
          }
        }
      }
      g.restore();
    }
    tex.needsUpdate = true;
  };
  update(0);
  return { group, update };
}
