import * as T from "three";
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, t) => {
  const k = clamp((t - a) / (b - a));
  return k * k * (3 - 2 * k);
};
export const gate = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
export const mix = T.MathUtils.lerp;
export function seed(s) {
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function contact(size) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"),
    grad = g.createRadialGradient(64, 64, 1, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,.85)");
  grad.addColorStop(0.32, "rgba(255,255,255,.57)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const mat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c),
    color: 0x050308,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const o = new T.Mesh(new T.PlaneGeometry(size, size), mat);
  o.rotation.x = -Math.PI / 2;
  o.position.y = 0.018;
  return o;
}
export function sigil() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d");
  g.translate(512, 512);
  g.strokeStyle = "#fff0b0";
  function circle(r, w, a = 0, b = TAU) {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, a, b);
    g.stroke();
  }
  for (const [r, w] of [
    [471, 1],
    [462, 2],
    [425, 1],
    [384, 2],
    [306, 1],
    [264, 3],
    [256, 1],
  ])
    circle(r, w);
  const rand = seed(344);
  for (let i = 0; i < 112; i++) {
    g.save();
    g.rotate((i * TAU) / 112);
    g.fillStyle = i % 4 ? "#a86939" : "#fff1af";
    g.fillRect(0, 435, i % 4 ? 1.7 : 3, i % 4 ? 6 : 14);
    g.restore();
  }
  for (let i = 0; i < 48; i++) {
    g.save();
    g.rotate((i * TAU) / 48);
    g.translate(0, -402);
    g.lineWidth = 2.1;
    g.beginPath();
    g.moveTo(-7, -7);
    g.lineTo(-1, -3);
    g.lineTo(4, -8);
    g.moveTo(-1, -4);
    g.lineTo(-1, 8);
    g.lineTo(5, 3);
    if (rand() > 0.4) {
      g.moveTo(-7, 1);
      g.lineTo(6, 1);
    }
    g.stroke();
    g.restore();
  }
  for (let i = 0; i < 8; i++) {
    circle(339, 2, (i * TAU) / 8 + 0.07, ((i + 1) * TAU) / 8 - 0.11);
    circle(345, 1, (i * TAU) / 8 + 0.2, ((i + 1) * TAU) / 8 - 0.09);
  }
  return new T.CanvasTexture(c);
}
