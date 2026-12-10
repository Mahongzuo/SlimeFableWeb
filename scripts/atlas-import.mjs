import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
const args = process.argv.slice(2),
  opt = (k) =>
    args
      .find((x) => x.startsWith('--' + k + '='))
      ?.split('=')
      .slice(1)
      .join('=');
const src = path.resolve(opt('source') || '../Gamedemo/world-slices-xl'),
  gen = path.join(src, 'generations/sonnet-5.6-next-new-checkpoint');
const dest = 'src/world-atlas/series/world-slices/upstream',
  vol = opt('volume'),
  dry = args.includes('--dry-run');
if (vol && !/^[1-5]$/.test(vol)) throw Error('Expected --volume=1..5');
const hash = (b) => createHash('sha256').update(b).digest('hex'),
  read = (p) => (fs.existsSync(p) ? fs.readFileSync(p) : null);
const version = JSON.parse(fs.readFileSync(gen + '/node_modules/three/package.json')).version;
if (version !== '0.180.0') throw Error('Review renderer compatibility before updating Three');
const prior = JSON.parse(read(dest + '/snapshot.json') || '{"files":{}}'),
  files = { ...prior.files },
  changed = [],
  incoming = new Map();
function walk(dir) {
  for (const e of fs.readdirSync(gen + '/' + dir, { withFileTypes: true })) {
    const f = dir + '/' + e.name;
    if (e.isDirectory()) walk(f);
    else if (/\.(js|html|json)$/.test(f)) incoming.set(f, gen + '/' + f);
  }
}
walk('src');
for (const f of ['three.core.min.js', 'three.module.min.js'])
  incoming.set('three/' + f, gen + '/node_modules/three/build/' + f);
incoming.set('three/LICENSE', gen + '/node_modules/three/LICENSE');
incoming.set('LICENSE', src + '/LICENSE');
const shared = [],
  pending = [];
for (const f of new Set([...incoming.keys(), ...Object.keys(files)])) {
  const m = f.match(/^src\/maps\/vol(\d+)\//);
  if (vol && m && m[1] !== vol) continue;
  const next = incoming.has(f) ? fs.readFileSync(incoming.get(f)) : null,
    out = dest + '/' + f,
    old = read(out),
    id = next && hash(next);
  if (old && hash(old) !== files[f] && hash(old) !== id) throw Error('Locally edited upstream file: ' + f);
  if (id === files[f] && old && hash(old) === id) continue;
  if (!/^[\w./-]+$/.test(f) || f.includes('..')) throw Error(f);
  if (vol && !m) shared.push(f);
  changed.push(f);
  pending.push(() => {
    if (next) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, next);
      files[f] = id;
    } else {
      if (old) fs.unlinkSync(out);
      delete files[f];
    }
  });
}
console.log(
  changed.length + ' changed',
  changed.slice(0, 25),
  'Recheck terrain, clearance, building overlap and anchors in',
  vol ? 'volume ' + vol : 'all volumes',
);
if (!dry && shared.length) throw Error('Shared dependencies changed. Import all volumes: ' + shared.join(', '));
if (!dry) {
  pending.forEach((f) => f());
  fs.writeFileSync(
    dest + '/snapshot.json',
    JSON.stringify(
      { version: 1, three: version, files: Object.fromEntries(Object.entries(files).sort()) },
      null,
      2,
    ) + '\n',
  );
  fs.mkdirSync('public/licenses', { recursive: true });
  fs.writeFileSync(
    'public/licenses/world-slices.txt',
    fs.readFileSync(dest + '/LICENSE') + '\n' + fs.readFileSync(dest + '/three/LICENSE'),
  );
}
