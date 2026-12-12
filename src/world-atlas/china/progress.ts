// Fictional street stories. Region IDs and old city scores stay stable across imports.
export const slugs = 'beijing shanghai guangzhou nanjing jinan hangzhou chongqing shenzhen'.split(' ');
export const cityKeys = slugs.map((s) => 'world-slices/vol03/' + s);
export type Run = { time: number; points: number[][] };
export type Paper = {
  side: number[];
  found: number;
  fun: number;
  choice: number;
  kite: number;
  service: number;
  ghost?: Run;
};
export type Shadows = { pages: Paper[]; last: number; final: number; met: boolean };
const safe = (x: number | undefined, cap: number) =>
  Number.isFinite(x) ? Math.max(0, Math.min(cap, Math.floor(x!))) : 0;
export function readShadows(data?: Shadows): Shadows {
  return {
    last: safe(data?.last, 7),
    final: safe(data?.final, 3),
    met: data?.met === true,
    pages: slugs.map((_, i) => {
      const p = data?.pages?.[i],
        g = p?.ghost;
      const page: Paper = {
        side: [0, 1].map((n) => safe(p?.side?.[n], 3)),
        found: safe(p?.found, 31),
        fun: safe(p?.fun, 15),
        choice: safe(p?.choice, 255),
        kite: safe(p?.kite, 7),
        service: safe(p?.service, 99999),
      };
      if (
        i === 7 &&
        g &&
        Number.isFinite(g.time) &&
        g.time > 0 &&
        Array.isArray(g.points) &&
        g.points.length >= 2 &&
        g.points.length <= 1800 &&
        g.points.every(
          (q) => Array.isArray(q) && q.length === 3 && q.every((x) => Number.isFinite(x) && Math.abs(x) < 6000),
        )
      )
        page.ghost = g;
      return page;
    }),
  };
}
export function combineShadows(a?: Shadows, b?: Shadows) {
  const x = readShadows(a),
    y = readShadows(b);
  if (!a || y.final > x.final) x.last = y.last;
  x.met ||= y.met;
  x.final = Math.max(x.final, y.final);
  x.pages.forEach((p, i) => {
    const q = y.pages[i];
    p.found |= q.found;
    p.fun |= q.fun;
    p.service = Math.max(p.service, q.service);
    if (q.ghost && (!p.ghost || q.ghost.time < p.ghost.time)) p.ghost = q.ghost;
    if (!a || q.side[1] > p.side[1] || q.side[0] > p.side[0]) p.choice = q.choice;
    if (!a) p.kite = q.kite;
    p.side = p.side.map((v, n) => Math.max(v, q.side[n]));
  });
  return x;
}
