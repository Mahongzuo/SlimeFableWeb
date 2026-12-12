/** Headless static cost, separated from full-scene GPU timings. */
import { buildField } from '../src/whale-post/runtime';
import { sites, post, world } from '../src/whale-post/book';
import { freshLife } from '../src/life/state';
import { writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { performance } from 'node:perf_hooks';
async function measure() {
  const bundle = await build({
    entryPoints: ['src/whale-post/runtime.ts', 'src/whale-post/journal.ts'],
    bundle: true,
    splitting: true,
    minify: true,
    format: 'esm',
    outdir: 'whale-size',
    external: ['three', '../audio/*', '../life/*', '../i18n/*', '../ui/*'],
    write: false,
  });
  const modules = bundle.outputFiles.map((f) => ({
    name: f.path.split(/[\\/]/).pop(),
    bytes: f.contents.length,
    gzip: gzipSync(f.contents).length,
  }));
  const areas = [];
  for (const s of [...sites, post]) {
    const life = freshLife();
    const slime = {
      position: world(s),
      velocity: [0, 0, 0],
      keys: new Set(),
      world: { fluid: () => null },
      generation: 0,
    };
    const begin = performance.now();
    const field = buildField(s, { life, slime, toast() {}, save() {}, sync() {}, sound() {} } as any);
    const buildMs = performance.now() - begin;
    let meshes = 0,
      calls = 0,
      triangles = 0;
    field.root.traverse((obj: any) => {
      if (!obj.isMesh) return;
      meshes++;
      calls += obj.material.transparent && obj.material.side === 2 ? 2 : 1;
      triangles +=
        ((obj.geometry.index?.count ?? obj.geometry.attributes.position.count) / 3) * (obj.count ?? 1);
    });
    const samples = [];
    for (let i = 0; i < 205; i++) {
      const start = performance.now();
      field.update(1 / 60, 0.35, 0.3);
      if (i >= 25) samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    areas.push({
      id: s.id,
      meshes,
      calls,
      triangles,
      buildMs: +buildMs.toFixed(2),
      medianMs: +samples[90].toFixed(3),
      p95Ms: +samples[170].toFixed(3),
    });
    field.dispose();
  }
  const data = { modules, combinedGzip: modules.reduce((n, m) => n + m.gzip, 0), areas };
  writeFileSync('qa/evidence/whale-post/cost.json', JSON.stringify(data, null, 2));
  console.table(areas);
  console.log('gzip bytes', data.combinedGzip);
  if (areas.some((q) => q.calls > 150)) process.exitCode = 1;
}
void measure();
