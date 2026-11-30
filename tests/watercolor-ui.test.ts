import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {ALL_HAND_ICON_IDS, elementHandIcon, handIcon, iconFromLegacy} from '../src/ui/hand-icons';
import {WATERCOLOR_ASSETS, initWatercolorTheme, svgDataUri} from '../src/ui/watercolor-assets';

test('hand-icons renders valid accessible inline SVGs for every registered icon and legacy emoji', () => {
  assert.ok(ALL_HAND_ICON_IDS.length >= 55, `expected >= 55 icons, got ${ALL_HAND_ICON_IDS.length}`);
  for (const id of ALL_HAND_ICON_IDS) {
    const svg = handIcon(id, {size: 18});
    assert.match(svg, /^<svg class="hi" data-icon="[^"]+" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">.*<\/svg>$/s, `invalid SVG for ${id}`);
  }
  for (const emoji of ['🐚', '📖', '💾', '🏡', '🏛️', '🦌', '🍳', '🎣', '⛵', '🐾', '🌱', '📐', '🎁', '🏅', '⚠️', '💧', '🍃', '🔥', '⚡', '🪨', '🌑']) {
    const out = iconFromLegacy(emoji, {size: 16});
    assert.match(out, /^<svg class="hi" data-icon="/, `emoji ${emoji} should map to hand SVG`);
  }
  // Unknown dynamic emoji degrades safely to an SVG star badge rather than raw emoji
  assert.match(iconFromLegacy('🛸'), /data-icon="star"/);
  for (let el = 0; el <= 6; el++) {
    assert.match(elementHandIcon(el), /data-icon="el-/);
  }
});

test('watercolor-assets generates valid CSS url() SVG data URIs with no unescaped hashes or quotes', () => {
  for (const [key, uri] of Object.entries(WATERCOLOR_ASSETS)) {
    assert.ok(uri.startsWith('url("data:image/svg+xml,'), `${key} should start with data URI`);
    assert.ok(uri.endsWith('")'), `${key} should close url(...)`);
    const payload = uri.slice('url("data:image/svg+xml,'.length, -2);
    assert.ok(!payload.includes('#'), `${key} payload must escape # as %23`);
    assert.ok(!payload.includes('"'), `${key} payload must not contain raw double quotes`);
  }
  assert.equal(svgDataUri('<svg fill="#abc"/>'), `url("data:image/svg+xml,%3Csvg fill='%23abc'/%3E")`);
  // Safe no-op in Node SSR environment
  assert.doesNotThrow(() => initWatercolorTheme());
});

test('core UI modules do not embed raw OS color emojis in rendered chrome', () => {
  const emojiRe = /\p{Extended_Pictographic}/gu;
  for (const rel of [
    'src/ui/game-ui.ts',
    'src/ui/life-ui.ts',
    'src/ui/build-ui.ts',
    'src/ui/slime-hud.ts',
    'src/ui/companion-panel.ts',
  ]) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    // Allow unicode shell symbol only inside regex replace like .replace(/🐚/g, ...)
    const stripped = src.replace(/\/[^/\n]+\/[gimsuy]*/g, '');
    const found = stripped.match(emojiRe) ?? [];
    assert.deepEqual(found, [], `${rel} still contains raw OS emojis: ${found.join(' ')}`);
  }
});
