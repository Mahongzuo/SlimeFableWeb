import {onLocale, tx} from './locale';

type RefreshTexture = {needsUpdate: boolean};

/** Draw a canvas label in the active language and repaint it when the language changes. */
export function trackCanvasText(texture: RefreshTexture, text: string, paint: (shown: string) => void) {
  const run = () => {
    paint(tx(text));
    texture.needsUpdate = true;
  };
  run();
  return onLocale(run);
}
