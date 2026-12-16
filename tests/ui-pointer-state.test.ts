import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (rel: string) => fs.readFileSync(path.join(process.cwd(), rel), 'utf8');

test('LifeUI hand-book (B) has close button, backdrop overlay, and pointer lock + inputLock wiring', () => {
  const lifeUi = read('src/ui/life-ui.ts');
  assert.match(lifeUi, /class="dex-overlay hidden"/);
  assert.match(lifeUi, /data-dex-close/);
  assert.match(lifeUi, /onRequestClose\?: \(\) => void/);
  assert.match(lifeUi, /class="dex-side"/);
  assert.match(lifeUi, /class="dex-main"/);
  assert.match(lifeUi, /class="dex-group"/);
  assert.match(lifeUi, /class="dex-body"/);

  const game = read('src/game/game.ts');
  assert.match(game, /setMenuPointer\('dex', open, restore\)/);
  assert.match(game, /this\.openDexTab\('museum'\)/);
  assert.match(game, /if \(this\.life\.dexOpen\) \{ e\.preventDefault\(\); this\.closeDex\(false\); return; \}/);
  assert.match(game, /if \(this\.state === 'pause' \|\| this\.state === 'sky' \|\| this\.state === 'shop'\)/);
});

test('MenuPointerId values are isolated per subsystem and angling only unlocks on stop()', () => {
  const character = read('src/slime/character.ts');
  for (const id of ['alt', 'voyage', 'quickMenu', 'angling', 'orchard', 'help', 'dex', 'companions', 'people', 'map', 'sports', 'duel', 'flight', 'gate']) {
    assert.ok(character.includes(`'${id}'`), `MenuPointerId missing '${id}'`);
  }
  assert.match(character, /if\(e\.code==='Escape'&&!this\.pointerMenus\.size&&!this\.inputLock\)this\.pause\(\)/);
  assert.match(character, /wheel',e=>\{if\(this\.mode==='play'&&!this\.pointerMenus\.size&&!this\.inputLock\)/);

  const angling = read('src/home/angling.ts');
  const falseCalls = angling.match(/setMenuPointer\('angling',\s*false\)/g) ?? [];
  assert.equal(falseCalls.length, 1, 'angling should only release menu pointer in stop()');
  assert.match(angling, /'Digit8'/);
});

test('Level pause overlays support Escape to resume play', () => {
  for (const file of [
    'src/level/explore.ts',
    'src/level/chronicle.ts',
    'src/level/folio.ts',
    'src/level/runner.ts',
    'src/level/solstice.ts',
    'src/level/lander.ts',
  ]) {
    const src = read(file);
    assert.match(src, /e\.code === 'Escape'.*resume\(false\)/, `${file} should resume on Escape while paused`);
  }
});
