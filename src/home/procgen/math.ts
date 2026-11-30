/** Seeded random numbers, value noise and small vector helpers shared by the Home generators. Pure; safe in a Worker. */
export type Vec3 = [number, number, number];
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** mulberry32: a fixed seed always yields the same sequence. */
export const RNG = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const h2 = (x: number, y: number) => {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export const vnoise = (x: number, y: number) => {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return mix(mix(h2(xi, yi), h2(xi + 1, yi), a), mix(h2(xi, yi + 1), h2(xi + 1, yi + 1), a), b);
};
export const fbm = (x: number, y: number, octaves: number) => {
  let s = 0, a = 0.5;
  for (let i = 0; i < octaves; i++) { s += a * vnoise(x, y); const t = x * 1.6 + y * 1.2 + 17.1; y = y * 1.6 - x * 1.2 + 9.7; x = t; a *= 0.5; }
  return s / (1 - a * 2);
};
export const vnorm = (v: Vec3): Vec3 => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const vcross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const rUnit = (rng: () => number): Vec3 => { const z = rng() * 2 - 1, a = rng() * TAU, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };
