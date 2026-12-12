import type { Build } from '../build';
export const mounted = new WeakMap<object, Build>();
export function register(b: Build) {
  if (!b.ctx) return;
  mounted.set(b.ctx, b);
  b.cleanup.push(() => {
    if (mounted.get(b.ctx) === b) mounted.delete(b.ctx);
  });
}
