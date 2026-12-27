import * as T from 'three';
import type { HouseDesign, HouseLayout } from './design';
import { type Point } from './round-wing';
import { roofUnion, elevation, creases } from './roof-union';
import { homeSurfaceMaterial } from '../architecture-surfaces';
import type { HomeSurface } from '../home-surface-maps';

type V = [number, number, number];
type Skin = 'wall' | 'tile' | 'timber' | 'floor' | 'gold' | 'glass' | 'stone';
type Section = { face: number; level: number; type: string; skin: Skin; positions: number[] };
const at = (p: Point, y: number): V => [p.x, y, p.z];
const near = (x: number, y: number) => Math.abs(x - y) < 1e-6;

// Batch by finish and cutaway sector, never by individual window or tile.
export function architecture(
  d: HouseDesign,
  plan: HouseLayout,
  panes: T.Material,
  wallSurface: HomeSurface,
  wall: number,
  trim: number,
  tile: number,
  attach: (mesh: T.Mesh, level: number, face: number, type: string) => void
) {
  const batches = new Map<string, Section>();
  let level = 0,
    face = -1,
    type = 'body';
  function tri(skin: Skin, a: V, b: V, c: V) {
    const key = [level, face, type, skin].join('/');
    let batch = batches.get(key);
    if (!batch) batches.set(key, (batch = { skin, level, face, type, positions: [] }));
    batch.positions.push(...a, ...b, ...c);
  }
  function quad(s: Skin, a: V, b: V, c: V, e: V) {
    tri(s, a, b, c);
    tri(s, a, c, e);
  }
  function beam(s: Skin, a: V, b: V, r: number) {
    const axis = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (axis.lengthSq() < 1e-8) return;
    axis.normalize();
    const side = axis
      .clone()
      .cross(Math.abs(axis.y) > 0.95 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0))
      .normalize();
    const up = side.clone().cross(axis);
    const vertex = (v: V, i: number): V => {
      const angle = (Math.PI * i) / 3;
      return new T.Vector3(...v)
        .addScaledVector(side, r * Math.cos(angle))
        .addScaledVector(up, r * Math.sin(angle))
        .toArray() as V;
    };
    for (let i = 0; i < 6; i++) quad(s, vertex(a, i), vertex(a, i + 1), vertex(b, i + 1), vertex(b, i));
  }

  const wing = plan.wing;
  if (wing) {
    const { radius, panels, seam, x, tower } = wing;
    const end = d.floors;
    const anchor = { x: seam + (x + radius - seam) * 0.42, z: 0 };
    const pos = (i: number, y: number, depth = 0): V => {
      const angle = depth === 0 ? wing.turn : Math.acos((seam - x) / (radius + depth));
      const phi = angle * ((2 * i) / panels - 1);
      const flashing = depth === 0.19 && (i === 0 || i === panels) ? 0.075 : 0;
      return [x + (radius + depth) * Math.cos(phi) - flashing, y, (radius + depth) * Math.sin(phi)];
    };
    const band = (i: number, s: Skin, b: number, t: number, depth = 0) => {
      quad(s, pos(i, b, depth), pos(i, t, depth), pos(i + 1, t, depth), pos(i + 1, b, depth));
    };
    const lip = (i: number, s: Skin, y: number, inner: number, outer: number) => {
      quad(s, pos(i, y, inner), pos(i + 1, y, inner), pos(i + 1, y, outer), pos(i, y, outer));
    };
    for (level = 0; level <= end; level++) {
      const y = plan.rise + level * d.height,
        base = level ? y - 0.14 : y - 0.52;
      type = level === end ? 'roof' : 'body';
      face = -1;
      for (let i = 0; i < panels; i++) {
        tri('floor', at(anchor, y), pos(i, y), pos(i + 1, y));
        tri('timber', at(anchor, base), pos(i + 1, base), pos(i, base));
        band(i, level ? 'timber' : 'stone', base, y);
      }
      tri('floor', at(anchor, y), pos(panels, y), pos(0, y));
      tri('timber', at(anchor, base), pos(0, base), pos(panels, base));
      if (level === end) break;
      const bottom = y + Math.max(0.48, d.sill),
        top = y + d.height - 0.42;
      for (let i = 0; i < panels; i++) {
        const angle = wing.turn * ((2 * (i + 0.5)) / panels - 1);
        face = angle < -0.91 ? 2 : angle > 0.91 ? 0 : 1;
        const glazed = i % 4 === 1 || i % 4 === 2;
        for (const depth of [0, -0.16]) {
          band(i, 'wall', y, glazed ? bottom : y + d.height - 0.14, depth);
          if (glazed) band(i, 'wall', top, y + d.height - 0.14, depth);
        }
        if (glazed) {
          band(i, 'glass', bottom, top, -0.068);
          lip(i, 'timber', bottom, -0.16, 0.048);
          lip(i, 'timber', top, -0.16, 0.048);
          band(i, 'timber', bottom - 0.078, bottom, 0.048);
          band(i, 'timber', top, top + 0.08, 0.048);
          band(i, 'timber', top - 0.29, top - 0.244, -0.035);
          const j = i % 4 === 1 ? i : i + 1;
          quad(
            'timber',
            pos(j, bottom, -0.16),
            pos(j, bottom, 0.034),
            pos(j, top, 0.034),
            pos(j, top, -0.16)
          );
          beam('timber', pos(j, bottom - 0.075, 0.015), pos(j, top + 0.08, 0.015), 0.052);
        }
        if (i % 4 === 2) beam('timber', pos(i, bottom, -0.04), pos(i, top, -0.04), 0.026);
        if (i % 4 === 0 && i) beam('timber', pos(i, y, 0.018), pos(i, y + d.height - 0.14, 0.018), 0.061);
      }
    }
    face = -1;
    type = 'roof';
    const y = plan.rise + end * d.height,
      cap = y + (tower ? 1.15 : 0.21);
    const crown = cap + radius * (tower ? 1.27 : 0.48) * (d.pitch ?? 1);
    const peak: V = [tower ? x : anchor.x, crown, 0];
    const farBand = (i: number) => band(i, 'wall', plan.rise, y);
    for (let i = 0; i < panels; i++) {
      type = 'far';
      farBand(i);
      type = 'skyline';
      band(i, 'wall', y, cap - 0.14);
      lip(i, 'timber', cap - 0.14, 0, 0.015);
      band(i, 'timber', cap - 0.14, cap, 0.015);
      lip(i, 'timber', cap, 0.015, 0.19);
      tri('tile', pos(i, cap, 0.19), pos(i + 1, cap, 0.19), peak);
      type = 'roof';
      if (i % 4 === 0) beam('timber', pos(i, cap, 0.19), peak, 0.042);
      beam('tile', pos(i, cap, 0.19), pos(i + 1, cap, 0.19), 0.066);
      if (tower && i % 4 === 2) beam('gold', pos(i, y + 0.23, 0.04), pos(i, cap - 0.31, 0.04), 0.041);
    }
    // The rear edge of the cap returns over the join. This rakes the
    // closing wall away from the adjoining vertical gable or fascia.
    type = 'skyline';
    quad('wall', pos(0, y), pos(panels, y), pos(panels, cap, 0.19), pos(0, cap, 0.19));
    tri('tile', pos(0, cap, 0.19), pos(panels, cap, 0.19), peak);
    type = 'roof';
    beam('timber', pos(panels, cap, 0.19), peak, 0.042);
    if (tower) {
      beam('gold', peak, [peak[0], crown + 0.48, 0], 0.061);
      beam('gold', [peak[0], crown + 0.11, 0], [peak[0], crown + 0.24, 0], 0.125);
    }
  }

  // One clipped envelope per roof height. An exposed edge gets a fascia,
  // a shared crease gets a single ridge, never a second overlapping skin.
  type = 'roof';
  face = -1;
  for (const height of new Set(plan.roofs.map((r) => r.level))) {
    if ((d.draft?.levels[height - 1]?.roof ?? d.roof) !== 7) continue;
    level = height;
    type = 'skyline';
    const rooms = plan.roofs.filter((r) => r.level === height);
    const { patches, borders } = roofUnion(rooms, d.pitch ?? 1, !d.shape && !wing ? d.eave ?? 0.29 : 0);
    const base = plan.rise + level * d.height,
      y = base + 0.135;
    for (const { poly, plane } of patches) {
      const v = (p: Point) => at(p, y + elevation(plane, p));
      for (let i = 2; i < poly.length; i++) tri('tile', v(poly[0]), v(poly[i - 1]), v(poly[i]));
      for (let i = 0; i < poly.length; i++) {
        const p = poly[i],
          q = poly[(i + 1) % poly.length];
        if (Math.hypot(q.x - p.x, q.z - p.z) < 1e-5) continue;
        if (near(elevation(plane, p), 0) && near(elevation(plane, q), 0)) {
          // A lower wing can end against the vertical wall of a taller storey.
          if (
            plan.rooms.some(
              (r) =>
                r.level === height &&
                near(p.z, q.z) &&
                near(p.z, r.z + r.d / 2) &&
                Math.abs((p.x + q.x) / 2 - r.x) <= r.w / 2
            )
          )
            continue;
          quad('timber', at(p, base), at(q, base), v(q), v(p));
          continue;
        }
      }
    }
    type = 'roof';
    for (const { p, q, plane } of creases(patches)) {
      beam('tile', at(p, y + elevation(plane, p)), at(q, y + elevation(plane, q)), 0.067);
    }
    for (const { p, q, h, k } of borders) {
      type = 'skyline';
      quad('wall', at(p, base), at(q, base), at(q, y + k), at(p, y + h));
      type = 'roof';
      beam('timber', at(p, y + h), at(q, y + k), 0.083);
      beam('timber', at(p, y - 0.05), at(q, y - 0.05), 0.068);
      const peak = h > k ? p : q;
      if (h > k) beam('timber', at(peak, y), at(peak, y + h), 0.058);
      for (const t of [0.25, 0.5, 0.75]) {
        const a = { x: p.x * (1 - t) + q.x * t, z: p.z + 0.015 };
        beam('timber', at(a, y), at(a, y + h * (1 - t) + k * t), 0.031);
      }
    }
  }
  const materials: Record<Exclude<Skin, 'glass'>, [HomeSurface, number]> = {
    wall: [wallSurface, wall],
    timber: ['timber', trim],
    floor: ['timber', 0xac8158],
    tile: ['clay', tile],
    stone: ['stone', 0x867c70],
    gold: ['paint', 0xe1aa4d],
  };
  for (const b of batches.values()) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.positions, 3));
    g.computeVertexNormals();
    const mat =
      b.skin === 'glass'
        ? panes
        : homeSurfaceMaterial(...materials[b.skin], { mapping: 'box', side: T.DoubleSide });
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = b.skin !== 'glass' && b.type !== 'far';
    mesh.receiveShadow = true;
    attach(mesh, b.level, b.face, b.type);
  }
}
