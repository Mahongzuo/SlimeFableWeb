import { build } from 'esbuild';
import path from 'node:path';
import fs from 'node:fs';
const base = 'src/world-atlas/series/world-slices',
  dir = path.resolve(base + '/upstream/src');
export async function survey(n) {
  const map = dir + '/maps/vol' + n;
  const {
    outputFiles: [file],
  } = await build({
    stdin: {
      contents:
        n === 5
          ? "export {views} from '@map/flight.js';export {sites} from '@map/plan.js'"
          : "export * from '@map/flight.js'",
      resolveDir: dir,
    },
    alias: { '@map': map },
    bundle: true,
    write: false,
    format: 'esm',
    platform: 'node',
  });
  const m = await import('data:text/javascript;base64,' + Buffer.from(file.contents).toString('base64'));
  return Array.from({ length: 8 }, (_, i) => {
    const [p, l, extra = []] = m.VIEWS?.[i] || [],
      views =
        n === 5
          ? m.sites[i].map(({ x, y, z, h }) => [
              [x + 100, y + (h || 90) + 90, z + 130],
              [x, y + (h || 90) * 0.4, z],
            ])
          : [[p, l], ...extra];
    const shots = (m.KEYS ?? []).filter((k) => k[1]?.[0] === i).map((k) => k[1].slice(1, 4));
    return { views, shots, sites: m.sites?.[i]?.map(({ id, x, y, z }) => ({ id, x, y, z })) };
  });
}
if (process.argv[1]?.endsWith('atlas-survey.mjs'))
  for (let n = 1; n <= 5; n++)
    console.log(
      n,
      (await survey(n)).map((r) => [r.views.length, r.shots.length, r.views[0], r.sites?.length]),
    );
