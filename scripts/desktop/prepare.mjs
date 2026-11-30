import { copyFile, mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = path.join(root, 'src-tauri', 'notices');
await mkdir(output, { recursive: true });
for (const page of ['index.html', 'level.html']) await stat(path.join(root, 'dist', page));
await copyFile(path.join(root, 'THIRD_PARTY_NOTICES.txt'), path.join(output, 'THIRD_PARTY_NOTICES.txt'));
await copyFile(path.join(root, 'docs/desktop-trial.md'), path.join(output, '试玩说明.md'));

async function copyCredits(directory, relative = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const source = path.join(directory, entry.name);
    const name = path.join(relative, entry.name);
    if (entry.isDirectory()) await copyCredits(source, name);
    else if (/^(license|notice|credits|attribution)/i.test(entry.name) || name.startsWith('licenses' + path.sep)) {
      const destination = path.join(output, name);
      await mkdir(path.dirname(destination), { recursive: true });
      await copyFile(source, destination);
    }
  }
}
await copyCredits(path.join(root, 'dist'));
