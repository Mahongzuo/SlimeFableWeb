import {invoke, isTauri} from '@tauri-apps/api/core';
import {getCurrentWindow} from '@tauri-apps/api/window';

export const desktopGame = isTauri();
let switching = false;
let wantsLook = false;
let looking = false;
let modal: HTMLDialogElement|null = null;
let centerUntil = 0;
let centerRequest = 0;

function centerCursor() {
  const request = ++centerRequest;
  centerUntil = performance.now() + 400;
  const clear = () => { if (request === centerRequest) centerUntil = 0; };
  void invoke<boolean>('center_game_cursor').then(moved => { if (!moved) clear(); }, clear);
}

function refreshLook() {
  modal = document.querySelector<HTMLDialogElement>('dialog[open]');
  const active = wantsLook && !document.hidden && document.hasFocus() && !modal;
  if (looking === active) return;
  looking = active;
  document.documentElement.classList.toggle('desktop-camera-look', active);
  if (active) centerCursor();
  else { centerRequest++; centerUntil = 0; }
}

export function setDesktopLook(wanted: boolean) {
  if (!desktopGame || (wantsLook === wanted && !(modal && !modal.isConnected))) return;
  wantsLook = wanted;
  refreshLook();
}

export function desktopLookActive() { return looking; }

export function desktopMouseDelta(event: PointerEvent): [number, number] {
  const x = event.clientX - innerWidth / 2, y = event.clientY - innerHeight / 2;
  if (performance.now() < centerUntil) {
    // A native warp can produce a large reverse movement. Keep only travel since the center.
    const jump = Math.abs(event.movementX) > innerWidth * .15 || Math.abs(event.movementY) > innerHeight * .15;
    if ((Math.abs(x) <= 1 && Math.abs(y) <= 1) ||
        (jump && Math.abs(x) < innerWidth * .12 && Math.abs(y) < innerHeight * .12)) {
      centerUntil = 0;
      return [Math.abs(x) <= 1 ? 0 : x, Math.abs(y) <= 1 ? 0 : y];
    }
  } else if (Math.abs(x) > innerWidth * .32 || Math.abs(y) > innerHeight * .32) {
    centerCursor();
  }
  return [event.movementX, event.movementY];
}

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
  window.addEventListener('focus', refreshLook);
  window.addEventListener('blur', () => setDesktopLook(false));
  window.addEventListener('pagehide', () => setDesktopLook(false));
  document.addEventListener('visibilitychange', refreshLook);
  new MutationObserver(refreshLook).observe(document.body, {subtree:true, attributes:true, attributeFilter:['open']});
  window.addEventListener('keydown', event => {
    if (event.code !== 'F11' && !(event.altKey && event.code === 'Enter') &&
        !(event.metaKey && event.ctrlKey && event.code === 'KeyF')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!event.repeat) void toggleDesktopFullscreen();
  }, true);
}
