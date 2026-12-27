import type { Rect } from './design';
import type { Point } from './round-wing';

// h(x,z) = a*x + b*z + c. A hip is the minimum of four planes.
// A junction is the maximum of the overlapping hips. Clip the lower
// surface away, including deterministic ownership of identical planes.
export type Plane = [number, number, number];
export type Patch = { poly: Point[]; plane: Plane };
const eps = 1e-8;
export const elevation = ([a, b, c]: Plane, p: Point) => a * p.x + b * p.z + c;
function delta(u: Plane, v: Plane): Plane {
  return [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
}
function clip(poly: Point[], line: Plane, side = 1) {
  const result: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      u = side * elevation(line, a),
      v = side * elevation(line, b);
    if (u >= -eps) result.push(a);
    if ((u > eps && v < -eps) || (u < -eps && v > eps)) {
      const t = u / (u - v);
      result.push({ x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) });
    }
  }
  return result;
}
export function signedArea(p: Point[]) {
  let area = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length];
    area += a.x * b.z - a.z * b.x;
  }
  return area * 0.5;
}
function subtract(p: Point[], mask: Plane[]) {
  // Disjoint masks must not subdivide a slope into redundant slivers.
  let common = p;
  for (const line of mask) {
    common = clip(common, line);
    if (signedArea(common) <= eps) return [p];
  }
  const out: Point[][] = [];
  for (const line of mask) {
    if (p.length < 3) break;
    const rest = clip(p, line, -1);
    if (signedArea(rest) > eps) out.push(rest);
    p = clip(p, line);
  }
  return out;
}
export function roofUnion(rooms: Rect[], pitch: number, eave = 0) {
  const pieces: Patch[] = [],
    borders: { p: Point; q: Point; h: number; k: number }[] = [];
  const parts = rooms.map((r) => ({
    l: r.x - r.w / 2 - eave,
    r: r.x + r.w / 2 + eave,
    b: r.z - r.d / 2 - eave,
    f: r.z + r.d / 2 + eave,
  }));
  const roofs = parts.map((r) => ({ ...r, gable: false }));
  // Extend wing slopes into adjoining halls. Never bridge the open courtyard.
  for (const r of roofs)
    for (const t of parts) {
      if (t.l > r.l + eps || t.r < r.r - eps) continue;
      if (Math.abs(t.f - r.b) < eps) r.b = (t.b + t.f) / 2;
      if (Math.abs(t.b - r.f) < eps) r.f = (t.b + t.f) / 2;
    }
  if (parts.length === 1) {
    const { l, r, b, f } = parts[0],
      mid = (l + r) / 2;
    const half = Math.min((r - l) * 0.27, (f - b) * 0.36);
    roofs.push({ l: mid - half, r: mid + half, b: (b + f) / 2, f, gable: true });
  }
  for (const { l, r, b, f, gable } of roofs) {
    const slope = pitch * Math.min(0.75, 6.8 / Math.min(r - l, f - b));
    const x = slope * (gable ? 1.15 : 1),
      z = slope;
    const planes: Plane[] = [
      [x, 0, -x * l],
      [-x, 0, x * r],
      [0, z, -z * b],
    ];
    if (!gable) planes.push([0, -z, z * f]);
    const corners = [
      { x: l, z: b },
      { x: r, z: b },
      { x: r, z: f },
      { x: l, z: f },
    ];
    for (const plane of planes) {
      let poly = corners;
      for (const p of planes) if (p !== plane) poly = clip(poly, delta(p, plane));
      if (signedArea(poly) > eps) pieces.push({ poly, plane });
    }
    if (gable) {
      const mid = (l + r) / 2,
        high = (mid - l) * x;
      borders.push(
        { p: { x: l, z: f }, q: { x: mid, z: f }, h: 0, k: high },
        { p: { x: mid, z: f }, q: { x: r, z: f }, h: high, k: 0 }
      );
    }
  }
  const patches: Patch[] = [];
  for (const [i, face] of pieces.entries()) {
    let regions = [face.poly];
    for (const [j, other] of pieces.entries()) {
      if (i === j) continue;
      const diff = delta(other.plane, face.plane),
        equal = diff.every((n) => Math.abs(n) < eps);
      if (equal && i < j) continue;
      const mask = other.poly.map((a, k): Plane => {
        const b = other.poly[(k + 1) % other.poly.length];
        return [a.z - b.z, b.x - a.x, a.x * b.z - b.x * a.z];
      });
      if (!equal) mask.push(diff);
      regions = regions.flatMap((poly) => subtract(poly, mask));
    }
    for (const poly of regions) if (signedArea(poly) > eps) patches.push({ poly, plane: face.plane });
  }
  return { patches, borders };
}

// Clipping can leave a long edge on one side and many short edges on
// the other. Use the actual shared intervals, once per pair of slopes.
export function creases(patches: Patch[]) {
  const result: { p: Point; q: Point; plane: Plane }[] = [];
  for (const [i, { poly, plane }] of patches.entries())
    for (let j = i + 1; j < patches.length; j++) {
      const other = patches[j],
        diff = delta(plane, other.plane);
      if (Math.hypot(diff[0], diff[1]) < eps) continue;
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k],
          b = poly[(k + 1) % poly.length];
        if (Math.abs(elevation(diff, a)) > eps || Math.abs(elevation(diff, b)) > eps) continue;
        const x = b.x - a.x,
          z = b.z - a.z,
          len = x * x + z * z;
        if (len < eps) continue;
        const along = (p: Point) => ((p.x - a.x) * x + (p.z - a.z) * z) / len;
        const at = (t: number) => ({ x: a.x + t * x, z: a.z + t * z });
        for (let n = 0; n < other.poly.length; n++) {
          const c = other.poly[n],
            d = other.poly[(n + 1) % other.poly.length];
          if (Math.abs(elevation(diff, c)) > eps || Math.abs(elevation(diff, d)) > eps) continue;
          // Both loops are counterclockwise. Shared edges have opposite directions.
          const lo = Math.max(0, along(d)),
            hi = Math.min(1, along(c));
          if (hi - lo > eps) result.push({ p: at(lo), q: at(hi), plane });
        }
      }
    }
  return result;
}
