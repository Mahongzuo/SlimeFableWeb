import {isTauri} from '@tauri-apps/api/core';
import {getCurrentWindow} from '@tauri-apps/api/window';

export const desktopGame = isTauri();
let switching = false;

export async function toggleDesktopFullscreen() {
  if (!desktopGame || switching) return;
  switching = true;
  try {
    const gameWindow = getCurrentWindow();
    await gameWindow.setFullscreen(!(await gameWindow.isFullscreen()));
  } catch (error) {
    console.error('无法切换游戏窗口全屏', error);
  } finally {
    switching = false;
  }
}

export function bindDesktopShortcuts() {
  if (!desktopGame) return;
  window.addEventListener('keydown', event => {
    if (event.code !== 'F11' && !(event.altKey && event.code === 'Enter') &&
        !(event.metaKey && event.ctrlKey && event.code === 'KeyF')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) void toggleDesktopFullscreen();
  }, true);
}
