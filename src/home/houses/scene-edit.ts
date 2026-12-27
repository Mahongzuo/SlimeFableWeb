import { arcHit } from './round-wing';
import { Matrix4, Ray } from 'three';
import { layout, type HouseData, type HouseLayout } from './design';
import { available, getFloor, draftProblem, type Cut } from './floor-plan';

export type WallTool = Cut['kind'] | 'fill' | 'paint';
export type WallHit = { edge: HouseLayout['edges'][number]; at: number };
export function pickFacade(
  ray: Ray,
  matrix: Matrix4,
  plan: HouseLayout,
  floor: number,
  height: number
): WallHit | undefined {
  const { origin: o, direction: v } = ray.clone().applyMatrix4(matrix.clone().invert());
  let best = Infinity,
    result: WallHit | undefined;
  for (const edge of plan.edges) {
    if (edge.inside || edge.level !== floor) continue;
    const a = edge.axis,
      b = a === 'x' ? 'z' : 'x';
    if (Math.abs(v[b]) < 1e-7 || v[b] * (edge.face < 2 ? 1 : -1) >= 0) continue;
    const t = (edge.at - o[b]) / v[b],
      at = o[a] + t * v[a],
      y = o.y + t * v.y - plan.rise - floor * height;
    if (t < 0 || t >= best || at < edge.lo || at > edge.hi || y < 0 || y > height) continue;
    best = t;
    result = { edge, at: Math.round(at * 20) / 20 };
  }
  if (
    result &&
    plan.wing &&
    arcHit(plan.wing, o, v, (t) => {
      const y = o.y + t * v.y - plan.rise - floor * height;
      return t < best && y >= 0 && y <= height;
    })
  )
    return;
  return result;
}
export function cutAt({ edge, at }: WallHit) {
  return edge.cuts.find((c) => Math.abs(c.at - at) <= c.size / 2 + 0.04);
}
export function opening(hit: WallHit, tool: WallTool, old?: Cut): Cut {
  return {
    kind: tool === 'fill' || tool === 'paint' ? 'window' : tool,
    size: tool === 'window' ? 0.95 : 1.35,
    ...old,
    at: hit.at,
  };
}
export function wallError(hit: WallHit, tool: WallTool, old?: Cut) {
  const { edge: e } = hit;
  if (tool === 'paint') return '';
  if (tool === 'fill') return cutAt(hit) ? '' : 'empty';
  const rest = e.cuts.filter((c) => c !== old);
  if (available(opening(hit, tool, old), e.lo, e.hi, rest)) return '';
  return cutAt(hit)?.kind === 'door' ? 'door' : 'space';
}
export function changeFacade(data: HouseData, hit: WallHit, tool: WallTool, old?: Cut) {
  if (wallError(hit, tool, old)) return;
  const next = structuredClone(data),
    { edge: e } = hit,
    f = getFloor(next, e.level);
  if (tool === 'paint') {
    const colors = (f.facades ??= {});
    colors[e.id] = ((colors[e.id] ?? f.paint ?? data.design.wall) + 1) % 6;
  } else {
    const remove = tool === 'fill' ? cutAt(hit) : old;
    const cuts = (f.changes[e.id] = e.cuts.filter((c) => c !== remove).map((c) => ({ ...c })));
    if (tool !== 'fill') cuts.push({ style: data.design.window, ...opening(hit, tool, old) });
  }
  if (!draftProblem(next, layout(next.design))) return next;
}
