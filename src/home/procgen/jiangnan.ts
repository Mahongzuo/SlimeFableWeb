// Jiangnan building parts: tile roofs with raised tile rows, framed wall openings, lattices.
// Pure geometry (no three.js), deterministic. Units are metres; a wall runs along x and faces +z / -z.
import {MeshBuilder, type BuiltMesh, type TubePoint} from './mesh-builder';
import {vcross, vnorm, type Vec3} from './math';

type P2 = [number, number];

/** Quad wound to face along its normals: pass corners in ring order, either direction. */
function face(mb: MeshBuilder, p: Vec3[], n: Vec3 | Vec3[], ao?: number) {
  const ns = (Array.isArray(n[0]) ? n : [n, n, n, n]) as Vec3[];
  const g = vcross([p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]]);
  const order = g[0] * ns[0][0] + g[1] * ns[0][1] + g[2] * ns[0][2] < 0 ? [3, 2, 1, 0] : [0, 1, 2, 3];
  const id = order.map(i => mb.v(p[i][0], p[i][1], p[i][2], ns[i][0], ns[i][1], ns[i][2], ao));
  mb.quad(id[0], id[1], id[2], id[3]);
}

/**
 * Frame round a wall opening: a reveal through the wall, a band on both faces standing `proud` of the wall, and
 * the band's outer edge returning into the wall. `inner` is the opening outline, `outer` the band outline, in the
 * same order. `smooth` shades a round opening as one curve.
 */
export function openingFrame(mb: MeshBuilder, inner: P2[], outer: P2[], halfWall: number, proud: number, smooth = false) {
  const n = inner.length, zf = halfWall + proud, zw = halfWall - 0.05;
  const cx = inner.reduce((s, p) => s + p[0], 0) / n, cy = inner.reduce((s, p) => s + p[1], 0) / n;
  const radial = (p: P2): Vec3 => vnorm([p[0] - cx, p[1] - cy, 0]);
  for (let i = 0; i < n; i++) {
    const a = inner[i], b = inner[(i + 1) % n], c = outer[(i + 1) % n], d = outer[i];
    const flat = vnorm([b[1] - a[1], a[0] - b[0], 0]), sign = flat[0] * (a[0] - cx) + flat[1] * (a[1] - cy) < 0 ? -1 : 1;
    const out: Vec3 = [flat[0] * sign, flat[1] * sign, 0], oa = smooth ? radial(a) : out, ob = smooth ? radial(b) : out;
    const neg = (v: Vec3): Vec3 => [-v[0], -v[1], 0];
    face(mb, [[a[0], a[1], -zf], [b[0], b[1], -zf], [b[0], b[1], zf], [a[0], a[1], zf]], [neg(oa), neg(ob), neg(ob), neg(oa)], 0.7);
    for (const s of [-1, 1]) {
      face(mb, [[a[0], a[1], s * zf], [b[0], b[1], s * zf], [c[0], c[1], s * zf], [d[0], d[1], s * zf]], [0, 0, s]);
      face(mb, [[d[0], d[1], s * zf], [c[0], c[1], s * zf], [c[0], c[1], s * zw], [d[0], d[1], s * zw]], [oa, ob, ob, oa]);
    }
  }
}

export interface TileRoof {x0: number; x1: number; ridgeY: number; eaveY: number; halfDepth: number; spacing?: number; sag?: number}
/**
 * Double-pitched tile coping or roof with its ridge along x: a thin pan slab per slope, a raised tile row every
 * `spacing` metres running from ridge to eave, a ridge beam and upturned ridge ends.
 * Rows sit half sunk in the pan and the beam straddles the ridge, so no two faces share a plane.
 */
export function tileRoof(mb: MeshBuilder, r: TileRoof) {
  const spacing = r.spacing ?? 0.19, sag = r.sag ?? 0.02, thick = 0.05, steps = 4;
  const at = (t: number): P2 => [r.ridgeY - (r.ridgeY - r.eaveY) * t - sag * Math.sin(Math.PI * t), r.halfDepth * t];
  for (const s of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const [ya, za] = at(i / steps), [yb, zb] = at((i + 1) / steps), up = vnorm([0, zb - za, s * (ya - yb)]), down: Vec3 = [-up[0], -up[1], -up[2]];
      face(mb, [[r.x0, ya, s * za], [r.x1, ya, s * za], [r.x1, yb, s * zb], [r.x0, yb, s * zb]], up, 0.8);
      face(mb, [[r.x0, ya - thick, s * za], [r.x1, ya - thick, s * za], [r.x1, yb - thick, s * zb], [r.x0, yb - thick, s * zb]], down, 0.5);
      for (const x of [r.x0, r.x1]) face(mb, [[x, ya, s * za], [x, yb, s * zb], [x, yb - thick, s * zb], [x, ya - thick, s * za]], [x === r.x0 ? -1 : 1, 0, 0], 0.7);
    }
    const [ye, ze] = at(1);
    face(mb, [[r.x0, ye, s * ze], [r.x1, ye, s * ze], [r.x1, ye - thick, s * ze], [r.x0, ye - thick, s * ze]], [0, 0, s], 0.7);
    const rows = Math.max(2, Math.round((r.x1 - r.x0 - 0.2) / spacing)), first = (r.x0 + r.x1) / 2 - (rows - 1) * spacing / 2;
    for (let k = 0; k < rows; k++) {
      const pts: TubePoint[] = [];
      for (let i = 0; i <= steps; i++) { const t = 0.06 + 0.97 * i / steps, [y, z] = at(t); pts.push([first + k * spacing, y + 0.006, s * z, 0.042]); }
      mb.ao = 1; mb.tube(pts, 5, true);
    }
  }
  mb.ao = 0.85; mb.box(r.x0 + 0.06, r.ridgeY - 0.05, -0.055, r.x1 - 0.06, r.ridgeY + 0.1, 0.055, 0.015);
  for (const s of [-1, 1]) {
    const x = s < 0 ? r.x0 + 0.1 : r.x1 - 0.1;
    mb.tube([[x - s * 0.05, r.ridgeY + 0.03, 0, 0.05], [x + s * 0.03, r.ridgeY + 0.07, 0, 0.045], [x + s * 0.075, r.ridgeY + 0.17, 0, 0.032], [x + s * 0.06, r.ridgeY + 0.27, 0, 0.016]], 6, true);
  }
}

/** Outline points of a circle, counter-clockwise from +x. */
export const circleOutline = (cx: number, cy: number, radius: number, n: number): P2[] =>
  Array.from({length: n}, (_, i) => [cx + Math.cos(i / n * Math.PI * 2) * radius, cy + Math.sin(i / n * Math.PI * 2) * radius] as P2);
/** Tall hexagon with a point at top and bottom, counter-clockwise. */
export const hexOutline = (cx: number, cy: number, halfWidth: number, halfHeight: number): P2[] =>
  [[halfWidth, -0.48], [halfWidth, 0.48], [0, 1], [-halfWidth, 0.48], [-halfWidth, -0.48], [0, -1]].map(([x, y]) => [cx + x, cy + y * halfHeight] as P2);

/** Moon gate measurements (metres). Collision boxes in world/linqi/prop-structures.ts describe the same wall. */
export const MOON_GATE = {
  width: 6.01, height: 3.2, depth: 0.88, halfWall: 0.25, wallHalfWidth: 2.85, wallTop: 2.34,
  moon: {y: 1.1, radius: 1.0, band: 0.17}, windows: {x: 1.95, y: 1.42, halfWidth: 0.2, halfHeight: 0.4, band: 0.07},
};

/**
 * Moon gate parts other than the plastered wall: stone (moon ring, window frames, plinths), tile (coping,
 * window lattices) and timber (the beam under the coping). The wall itself is cut from MOON_GATE's outlines:
 * its openings lie inside the frames' bands, so every cut edge is hidden.
 */
export function moonGateParts(): {stone: BuiltMesh; tile: BuiltMesh; timber: BuiltMesh} {
  const g = MOON_GATE, stone = new MeshBuilder(1024), tile = new MeshBuilder(2048), timber = new MeshBuilder(64);
  stone.ao = 0.95;
  openingFrame(stone, circleOutline(0, g.moon.y, g.moon.radius, 40), circleOutline(0, g.moon.y, g.moon.radius + g.moon.band, 40), g.halfWall, 0.05, true);
  for (const s of [-1, 1]) {
    const w = g.windows, x = s * w.x;
    openingFrame(stone, hexOutline(x, w.y, w.halfWidth, w.halfHeight), hexOutline(x, w.y, w.halfWidth + w.band, w.halfHeight + w.band * 1.3), g.halfWall, 0.035);
    // plinth beside the ring, stopping clear of its band
    stone.box(s < 0 ? -g.wallHalfWidth - 0.04 : 0.96, -0.3, -g.halfWall - 0.045, s < 0 ? -0.96 : g.wallHalfWidth + 0.04, 0.3, g.halfWall + 0.045, 0.02);
    // lattice: bar ends run into the hollow of the frame
    tile.ao = 0.8;
    for (const bx of [-0.07, 0.07]) tile.box(x + bx - 0.014, w.y - w.halfHeight * 0.82, -0.03, x + bx + 0.014, w.y + w.halfHeight * 0.82, 0.03);
    for (const by of [-0.2, 0, 0.2]) tile.box(x - w.halfWidth - 0.03, w.y + by - 0.014, -0.022, x + w.halfWidth + 0.03, w.y + by + 0.014, 0.022);
  }
  tileRoof(tile, {x0: -g.width / 2 + 0.02, x1: g.width / 2 - 0.02, ridgeY: 2.9, eaveY: 2.52, halfDepth: g.depth / 2});
  timber.ao = 0.75; timber.box(-g.wallHalfWidth - 0.05, 2.3, -g.halfWall - 0.04, g.wallHalfWidth + 0.05, 2.63, g.halfWall + 0.04, 0.012);
  return {stone: stone.build(), tile: tile.build(), timber: timber.build()};
}
