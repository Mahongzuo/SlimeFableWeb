import type { HouseDesign, HouseLayout, Rect } from './design';

export type Point = { x: number; z: number };
export interface Wing {
  x: number;
  seam: number;
  radius: number;
  chord: number;
  turn: number;
  panels: number;
  tower: boolean;
}

// Keep all coordinates inside the existing, centred rectangular reservation.
// A tower has a longer sweep than the half-round bay and a narrower neck.
export function wing(d: HouseDesign): Wing | undefined {
  if (d.shape || !d.round) return;
  const radius = d.radius ?? 2.2,
    tower = d.round === 2,
    x = d.width / 2 - radius;
  const cos = tower ? -0.6 : 0;
  return {
    x,
    radius,
    tower,
    seam: x + cos * radius,
    turn: Math.acos(cos),
    chord: radius * Math.sqrt(1 - cos * cos),
    panels: tower ? 32 : 24,
  };
}
export function point(a: Wing, i: number, offset = 0): Point {
  const theta = a.turn * ((2 * i) / a.panels - 1),
    r = a.radius + offset;
  return { x: a.x + r * Math.cos(theta), z: r * Math.sin(theta) };
}
export function inWing(a: Wing | undefined, x: number, z: number, pad = 0) {
  return !!a && x >= a.seam + pad && Math.hypot(x - a.x, z) <= a.radius - pad;
}
export function wingFits(a: Wing | undefined, r: Rect) {
  return [-1, 1].every((i) =>
    [-1, 1].every((j) => inWing(a, r.x + (i * r.w) / 2, r.z + (j * r.d) / 2, 0.21))
  );
}
export function wingArea(a: Wing) {
  return a.radius * a.radius * (a.turn - Math.sin(a.turn) * Math.cos(a.turn));
}
export function wingParts(plan: Pick<HouseLayout, 'parts' | 'rise'>, a: Wing, d: HouseDesign, level: number) {
  const y = plan.rise + level * d.height,
    thickness = level ? 0.14 : 0.52;
  // Tangent boxes follow the actual chord of each visible facet. Glass is solid to the walker.
  for (let i = 0; i < a.panels; i++) {
    const p = point(a, i, -0.08),
      q = point(a, i + 1, -0.08);
    plan.parts.push({
      level,
      y,
      h: d.height - 0.14,
      kind: 'wall',
      face: 1,
      curved: true,
      x: (p.x + q.x) / 2,
      z: (p.z + q.z) / 2,
      w: 0.16,
      d: Math.hypot(q.x - p.x, q.z - p.z) + 0.025,
      yaw: Math.atan2(q.x - p.x, q.z - p.z),
    });
  }
  // Only the collision layer is striped. The visible slab uses a single polygon.
  const count = Math.ceil((a.x + a.radius - a.seam) / 0.14),
    step = (a.x + a.radius - a.seam) / count;
  for (let i = 0; i < count; i++) {
    const x = a.seam + (i + 0.5) * step;
    const depth = 2 * Math.sqrt(Math.max(0, a.radius ** 2 - (x - a.x) ** 2));
    plan.parts.push({
      x,
      z: 0,
      w: step + 0.002,
      d: depth,
      y: y - thickness,
      h: thickness,
      level,
      face: -1,
      kind: 'floor',
      curved: true,
    });
  }
}
export function drawWing(ctx: CanvasRenderingContext2D, a: Wing) {
  ctx.beginPath();
  const angle = Math.acos((a.seam - 0.08 - a.x) / (a.radius - 0.08));
  ctx.arc(a.x, 0, a.radius - 0.08, -angle, angle);
  ctx.fillStyle = '#d5c3a3';
  ctx.fill();
  ctx.strokeStyle = '#564232';
  ctx.lineWidth = 0.16;
  ctx.stroke();
}

// Check intersections along a horizontal ray, restricted to
// the exposed arc. The straight chord is already handled by plan.edges.
export function arcHit(a: Wing, o: Point, v: Point, accept: (t: number) => boolean) {
  const x = o.x - a.x,
    k = v.x * v.x + v.z * v.z;
  if (k < 1e-12) return false;
  const dot = x * v.x + o.z * v.z;
  const disc = dot * dot - k * (x * x + o.z * o.z - a.radius * a.radius);
  if (disc <= 0) return false;
  const root = Math.sqrt(disc);
  return [(-dot - root) / k, (-dot + root) / k].some((t) => t > 1e-6 && o.x + v.x * t >= a.seam && accept(t));
}
