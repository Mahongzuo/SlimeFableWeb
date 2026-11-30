import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  getRenderStyle,
  normalizeRenderStyle,
  onRenderStyleChange,
  RENDER_STYLE_NAMES,
  setRenderStyle,
} from '../src/home/render/style-pref';
import {clampRenderParams, DEFAULT_RENDER_PARAMS, RENDER_PARAM_BOUNDS} from '../src/home/render/params';

const src = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('render style preference normalizes, persists notifications, and restores default', () => {
  const initial = getRenderStyle();
  assert.equal(normalizeRenderStyle('classic'), 'classic');
  assert.equal(normalizeRenderStyle('watercolor'), 'watercolor');
  assert.equal(normalizeRenderStyle('unknown'), 'watercolor');
  assert.equal(normalizeRenderStyle(null), 'watercolor');
  assert.equal(RENDER_STYLE_NAMES.watercolor, '水彩绘本');
  assert.equal(RENDER_STYLE_NAMES.classic, '清透原版');

  const seen: string[] = [];
  const off = onRenderStyleChange((m) => seen.push(m));
  try {
    assert.equal(setRenderStyle('classic'), 'classic');
    assert.equal(getRenderStyle(), 'classic');
    assert.equal(setRenderStyle('watercolor'), 'watercolor');
    assert.equal(getRenderStyle(), 'watercolor');
    assert.deepEqual(seen, ['classic', 'watercolor']);
  } finally {
    off();
    setRenderStyle(initial);
  }
});

test('watercolor render parameters exist with valid defaults and clamp bounds', () => {
  const keys = ['watercolorGrade', 'inkStrength', 'painterlyStrength', 'paperGrainStrength'] as const;
  for (const k of keys) {
    const {min, max} = RENDER_PARAM_BOUNDS[k];
    assert.ok(DEFAULT_RENDER_PARAMS[k] >= min && DEFAULT_RENDER_PARAMS[k] <= max, `${k} default within bounds`);
  }
  const clampedHigh = clampRenderParams({
    watercolorGrade: 9,
    inkStrength: 5,
    painterlyStrength: 5,
    paperGrainStrength: 5,
  });
  assert.equal(clampedHigh.watercolorGrade, RENDER_PARAM_BOUNDS.watercolorGrade.max);
  assert.equal(clampedHigh.inkStrength, RENDER_PARAM_BOUNDS.inkStrength.max);
  assert.equal(clampedHigh.painterlyStrength, RENDER_PARAM_BOUNDS.painterlyStrength.max);
  assert.equal(clampedHigh.paperGrainStrength, RENDER_PARAM_BOUNDS.paperGrainStrength.max);

  const clampedLow = clampRenderParams({
    watercolorGrade: -2,
    inkStrength: -1,
    painterlyStrength: -1,
    paperGrainStrength: -1,
  });
  assert.equal(clampedLow.watercolorGrade, 0);
  assert.equal(clampedLow.inkStrength, 0);
  assert.equal(clampedLow.painterlyStrength, 0);
  assert.equal(clampedLow.paperGrainStrength, 0);
});

test('watercolor postprocess and pipeline obey whole-scene render budget and wire UI style switch', () => {
  const post = src('src/home/render/postprocess.ts');
  assert.match(post, /WATERCOLOR_PAINTERLY_FRAG/);
  assert.match(post, /uniform float uWatercolor;/);
  assert.match(post, /uniform float uInkStrength;/);
  assert.match(post, /uniform float uPainterlyTier;/);
  assert.match(post, /uniform float uPaperGrain;/);

  const pipeline = src('src/home/render/pipeline.ts');
  assert.equal(pipeline.match(/\.render\(this\.scene,/g)?.length, 2, 'strictly 2 whole-scene renders');
  assert.match(pipeline, /setWatercolorMaterialWeight/);

  const pbr = src('src/home/render/pbr-materials.ts');
  assert.match(pbr, /uWatercolorMat/);
  assert.match(pbr, /applyWatercolorWrap/);

  const ui = src('src/ui/game-ui.ts');
  assert.match(ui, /data-render-style/);
  assert.match(ui, /setRenderStyle/);
});
