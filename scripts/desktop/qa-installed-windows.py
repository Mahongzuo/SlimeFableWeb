"""Exercise an installed game on a non-interactive Win32 desktop with isolated storage."""
import argparse
import contextlib
import ctypes
import json
import os
import socket
import tempfile
import time
import urllib.request
import uuid
from pathlib import Path

import win32con
import win32api
import win32event
import win32gui
import win32process
import win32service
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('exe', type=Path)
parser.add_argument('backup', type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parents[2]
pointer_guard = """window.lockRequests ??= 0;
    Element.prototype.requestPointerLock = () => { window.lockRequests++; return Promise.resolve(); }"""
defense_progress = '1116-defense-arecibo-transmission'
ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))

@contextlib.contextmanager
def isolated_app(pw, profile, desk_name, desk):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    env = os.environ.copy()
    env['SLIMEFABLE_QA_NO_CURSOR_WARP'] = '1'
    env['WEBVIEW2_USER_DATA_FOLDER'] = str(profile)
    env['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = (
        f'--remote-debugging-port={port} --remote-debugging-address=127.0.0.1 --mute-audio '
        '--proxy-server=127.0.0.1:9 --disable-background-networking --ignore-gpu-blocklist '
        '--disable-renderer-backgrounding --disable-background-timer-throttling '
        '--disable-features=CalculateNativeWinOcclusion')
    startup = win32process.STARTUPINFO()
    startup.lpDesktop = desk_name
    proc, thread, pid, _ = win32process.CreateProcess(str(args.exe), None, None, None, False,
        win32con.CREATE_UNICODE_ENVIRONMENT, env, str(args.exe.parent), startup)
    try:
        endpoint = f'http://127.0.0.1:{port}'
        for _ in range(180):
            try:
                if json.load(urllib.request.urlopen(endpoint + '/json/list', timeout=1)):
                    break
            except OSError:
                pass
            if win32event.WaitForSingleObject(proc, 250) == 0:
                raise RuntimeError(f'Game exited: {win32process.GetExitCodeProcess(proc)}')
        browser = pw.chromium.connect_over_cdp(endpoint)
        ctx = browser.contexts[0]
        ctx.add_init_script(pointer_guard)
        page = ctx.pages[0]
        ctx.new_cdp_session(page).send('Emulation.setFocusEmulationEnabled', {'enabled': True})
        page.set_default_timeout(45000)
        page.wait_for_url('**/tauri.localhost/**', wait_until='domcontentloaded')
        page.evaluate(pointer_guard)
        def check_display(fullscreen):
            for _ in range(50):
                for hwnd in desk.EnumDesktopWindows():
                    if win32process.GetWindowThreadProcessId(hwnd)[1] != pid or not win32gui.IsWindowVisible(hwnd):
                        continue
                    if not win32gui.GetWindowText(hwnd).startswith('史莱姆寓言'):
                        continue
                    rect = win32gui.GetWindowRect(hwnd)
                    monitor = win32api.GetMonitorInfo(win32api.MonitorFromWindow(hwnd, 2))['Monitor']
                    caption = bool(win32gui.GetWindowLong(hwnd, win32con.GWL_STYLE) & win32con.WS_CAPTION)
                    if (fullscreen and rect == monitor and not caption) or (not fullscreen and rect != monitor and caption):
                        print('Native fullscreen' if fullscreen else 'Native window', rect, flush=True)
                        return
                page.wait_for_timeout(100)
            raise AssertionError(f'Expected native fullscreen={fullscreen}')
        yield page, check_display
    finally:
        for hwnd in desk.EnumDesktopWindows():
            if win32process.GetWindowThreadProcessId(hwnd)[1] == pid:
                win32gui.PostMessage(hwnd, win32con.WM_CLOSE, 0, 0)
        if win32event.WaitForSingleObject(proc, 10000) == win32con.WAIT_TIMEOUT:
            win32process.TerminateProcess(proc, 1)
        proc.Close()
        thread.Close()

def ready(page):
    page.wait_for_function("window.__slime?.ready && __game.state === 'play'", timeout=180000)
    later = page.get_by_text('暂时不养', exact=True)
    if later.is_visible():
        later.click()

def run(page, check_display):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    print('WebView', page.url, flush=True)
    ready(page)
    assert page.evaluate("location.hostname === 'tauri.localhost'")
    assert page.evaluate("window.__TAURI_INTERNALS__.invoke('center_game_cursor')") is False
    check_display(True)
    page.keyboard.press('F11')
    check_display(False)
    page.keyboard.press('F2')
    page.locator('[data-act="desktop-fullscreen"]').click()
    check_display(True)
    page.keyboard.press('F2')
    page.locator('[data-act="save-mgr"]').click()
    with page.expect_navigation(wait_until='domcontentloaded', timeout=60000):
        page.locator('[data-save-file]').set_input_files(args.backup)
    ready(page)
    assert page.evaluate("__game.save.data.life.coins === 123 && __game.save.data.souvenirs.includes('0101-1864')")
    x, y = page.evaluate("""() => {
        const canvas = __app.renderer.domElement;
        for (const fy of [.45,.55,.65]) for (const fx of [.4,.55,.65]) {
            const x = Math.round(innerWidth*fx), y = Math.round(innerHeight*fy);
            if (document.elementFromPoint(x,y) === canvas) return [x,y];
        }
        throw Error('No unobstructed canvas point');
    }""")
    hidden_cursor = "getComputedStyle(__app.renderer.domElement).cursor === 'none'"
    page.wait_for_function(hidden_cursor)
    page.mouse.move(x,y)
    yaw = page.evaluate('__slime.yaw')
    page.mouse.move(x+48,y)
    page.wait_for_function('v => Math.abs(__slime.yaw-v) > .02', arg=yaw)
    pitch = page.evaluate('__slime.pitch')
    page.mouse.move(x+48,y+32)
    page.wait_for_function('v => Math.abs(__slime.pitch-v) > .02', arg=pitch)
    for key in ('Alt', 'F2'):
        if key == 'Alt': page.keyboard.down('Alt')
        else: page.keyboard.press('F2')
        page.wait_for_function('!(' + hidden_cursor + ')')
        yaw = page.evaluate('__slime.yaw')
        page.mouse.move(x,y)
        assert abs(page.evaluate('__slime.yaw')-yaw) < .001
        if key == 'Alt': page.keyboard.up('Alt')
        else: page.keyboard.press('F2')
        page.wait_for_function(hidden_cursor)
        page.mouse.move(x+48,y)
        page.wait_for_function('v => Math.abs(__slime.yaw-v) > .02', arg=yaw)
    page.mouse.click(x,y)
    pos = page.evaluate('[...__slime.position]')
    page.keyboard.down('w')
    try:
        page.wait_for_function('p => Math.hypot(__slime.position[0]-p[0],__slime.position[2]-p[2]) > 0.1', arg=pos)
    finally:
        page.keyboard.up('w')
    page.keyboard.press('F1')
    page.wait_for_function("__game.state === 'guide'")
    page.wait_for_function('!(' + hidden_cursor + ')')
    page.keyboard.press('Escape')
    page.wait_for_function("__game.state === 'play' && __game.sound.ctx?.state === 'running'")
    assert page.evaluate('window.lockRequests === 0 && document.pointerLockElement === null')
    page.wait_for_function(hidden_cursor)
    print('No-button yaw and pitch, hidden play cursor, Alt/F2/F1 release and resume; zero browser locks', flush=True)
    print('Audio', page.evaluate('__game.sound.ctx.sampleRate'), flush=True)
    page.wait_for_function('__game.sound.media?.currentTime > 0 && !__game.sound.media.paused', timeout=30000)
    print('Island soundtrack', page.evaluate('decodeURI(__game.sound.media.currentSrc)'), flush=True)
    size = page.evaluate("""async () => {
      const r = await fetch('/ocean/cangque/court-mask.gz');
      if (!r.ok) throw Error(r.status);
      return (await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).byteLength;
    }""")
    assert size > 0
    assert page.evaluate("__app.ctx.renderer.info.render.triangles > 0")
    out = root / 'qa/evidence/desktop-trial.jpg'
    out.parent.mkdir(exist_ok=True, parents=True)
    page.locator('[data-act="quick-menu"]').click()
    page.locator('[data-act="desktop-fullscreen"]').wait_for(state='visible')
    page.screenshot(path=out, quality=85, timeout=60000)
    page.locator('[data-act="quick-menu"]').click()
    # Move the test player to the trigger of the actual November 16 defence gate.
    page.evaluate("""() => {
        __game.applyShowing('1116');
        const p = __game.portals.find(p => p.gate?.challenge?.id === '1116-defense');
        __slime.teleport([p.slot.position[0],0,p.slot.position[2]]);
    }""")
    page.wait_for_url('**/level.html?id=1116-defense*', timeout=90000)
    page.wait_for_function("window.__level?.phase === 'wave' || window.__level?.phase === 'build'", timeout=90000)
    assert page.evaluate("!document.documentElement.classList.contains('desktop-camera-look')")
    page.keyboard.press('Alt+Enter')
    check_display(False)
    page.keyboard.press('F11')
    check_display(True)
    page.locator('[data-pause]').click()
    page.locator('[data-home]').first.click()
    ready(page)
    assert page.evaluate("id => __game.save.data.visited.includes(id)", defense_progress)
    if errors:
        raise RuntimeError(errors)
    print('Import, movement, F1, WebGL, island gzip, gate and return passed', size, flush=True)

with tempfile.TemporaryDirectory(prefix='SlimeFable-WebView-QA-', ignore_cleanup_errors=True) as temp, sync_playwright() as pw:
    profile = Path(temp)
    desk_name = 'SlimeFableQA' + uuid.uuid4().hex
    desk = win32service.CreateDesktop(desk_name, 0, win32con.GENERIC_ALL, None)
    try:
        with isolated_app(pw, profile, desk_name, desk) as (page, check_display):
            run(page, check_display)
        with isolated_app(pw, profile, desk_name, desk) as (page, check_display):
            ready(page)
            check_display(True)
            assert page.evaluate("id => __game.save.data.life.coins === 123 && __game.save.data.visited.includes(id)", defense_progress)
            print('Relaunch preserved the browser backup and new desktop progress', flush=True)
    finally:
        desk.CloseDesktop()
