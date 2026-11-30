/**
 * Render style preference for Dewdrop Harbor ("watercolor" Ghibli storybook look vs "classic" calibrated look).
 * Mirrors src/audio/mix.ts so GameUI and HomeRenderPipeline stay in sync without touching src/game/game.ts.
 */
export type RenderStyleMode = 'watercolor' | 'classic';

export const RENDER_STYLE_KEY = 'slimefable.renderStyle';
export const RENDER_STYLE_NAMES: Record<RenderStyleMode, string> = {
  watercolor: '水彩绘本',
  classic: '清透原版',
};

const listeners = new Set<(mode: RenderStyleMode) => void>();

export function normalizeRenderStyle(raw: unknown): RenderStyleMode {
  return raw === 'classic' ? 'classic' : 'watercolor';
}

function readInitialStyle(): RenderStyleMode {
  try {
    if (typeof location !== 'undefined') {
      const q = new URLSearchParams(location.search).get('style');
      if (q === 'classic' || q === 'watercolor') return q;
    }
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(RENDER_STYLE_KEY);
      if (saved === 'classic' || saved === 'watercolor') return saved;
    }
  } catch {}
  return 'watercolor';
}

let currentStyle: RenderStyleMode = readInitialStyle();

export function getRenderStyle(): RenderStyleMode {
  return currentStyle;
}

export function setRenderStyle(mode: RenderStyleMode): RenderStyleMode {
  const next = normalizeRenderStyle(mode);
  currentStyle = next;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(RENDER_STYLE_KEY, next);
  } catch {}
  for (const fn of listeners) fn(next);
  return next;
}

export function onRenderStyleChange(fn: (mode: RenderStyleMode) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
