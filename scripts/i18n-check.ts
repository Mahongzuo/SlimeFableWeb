import {readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {hasPhrase} from '../src/i18n/locale';
import '../src/i18n/phrases';

const roots = [
  'src/ui',
  'content/gate-help.ts',
  'content/types.ts',
  'src/game/graphics.ts',
  'src/home/climate.ts',
  'src/home/render/style-pref.ts',
  'src/slime/elements.ts',
  'src/slime/skills.ts',
];

function collect(path: string, out: Set<string>) {
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const name of readdirSync(path)) collect(join(path, name), out);
    return;
  }
  if (!path.endsWith('.ts') && !path.endsWith('.html')) return;
  const text = readFileSync(path, 'utf8');
  const re = /(['"`])([^'"\n`]{0,800})\1/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    const value = match[2];
    if (!/[\u4e00-\u9fff]/.test(value)) continue;
    if (value.includes('${') || value.includes('<') || value.includes('`')) continue;
    out.add(value);
  }
}

const required = new Set<string>();
for (const root of roots) collect(root, required);
const missing = [...required].filter(text => !hasPhrase(text)).sort((a, b) => a.length - b.length || a.localeCompare(b, 'zh'));
if (process.argv.includes('--write-missing')) writeFileSync('scripts/_i18n-missing.json', JSON.stringify(missing, null, 2));
if (missing.length) {
  console.error(`i18n: ${missing.length} player-facing strings have no English.`);
  for (const line of missing.slice(0, 40)) console.error(' - ' + JSON.stringify(line));
  if (missing.length > 40) console.error(` ... and ${missing.length - 40} more`);
  process.exit(1);
}
console.log(`i18n: ${required.size} player-facing strings have English.`);
