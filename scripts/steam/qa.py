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
parser.add_argument('--capture',action='store_true',help='Capture current gameplay in a clean, isolated profile')
args = parser.parse_args()
root = Path(__file__).resolve().parents[2]
pointer_guard = """(() => { window.lockRequests ??= 0;
    Element.prototype.requestPointerLock = () => { window.lockRequests++; return Promise.resolve(); }; })()"""
defense_progress = '1116-defense-arecibo-transmission'
ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))

@contextlib.contextmanager
def isolated_app(pw, profile, desk_name, desk,user="qa1",offline=False):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    env = os.environ.copy()
    env["SLIME_QA_ACCOUNT"]=user
    env["SLIME_QA_ROOT"]=str(vault)
    if offline: env["SLIME_QA_OFFLINE"]="1"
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
        browser = pw.chromium.connect_over_cdp(endpoint,timeout=45000)
        ctx = browser.contexts[0]
        ctx.add_init_script(pointer_guard)
        page = ctx.pages[0]
        ctx.new_cdp_session(page).send('Emulation.setFocusEmulationEnabled', {'enabled': True})
        page.set_default_timeout(45000)
        page.wait_for_url('**/tauri.localhost/**', wait_until='domcontentloaded')
        page.evaluate(pointer_guard)
        page.on("pageerror",lambda e:print("WEBVIEW:",e,flush=True))
        page.on("console",lambda m:print("JS:",m.text[:180],flush=True) if m.type=="error" else None)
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


def dismiss_starter(page):
    for label in ("暂时不养","Not yet"):
        later=page.get_by_text(label,exact=True).first
        if later.is_visible():
            later.click()
            return

def ready(page):
    page.wait_for_function("window.__slime?.ready && __game.state === 'play' || document.body.innerText.includes('Cannot open this profile')",timeout=190000)
    if not page.evaluate("!!window.__game"):
        print(page.locator("body").inner_text(),flush=True)
        raise AssertionError("Steam test profile did not load")
    for _ in range(12):
        dismiss_starter(page)
        if page.evaluate("__game.canToggleWorldOverlay()"): break
        page.wait_for_timeout(300)
    print('Ready',page.evaluate("[window.isTauri,window.lockRequests,document.pointerLockElement!==null]"),flush=True)
    assert page.evaluate("document.pointerLockElement === null")

with tempfile.TemporaryDirectory(prefix='SlimeFable-Steam-QA-',ignore_cleanup_errors=True) as temp,sync_playwright() as pw:
    profile=Path(temp)/'webview'
    vault=Path(temp)/'vault'
    evidence=root/'qa/evidence/steam'
    evidence.mkdir(exist_ok=True,parents=True)
    desk_name='SteamQA'+uuid.uuid4().hex
    desk=win32service.CreateDesktop(desk_name,0,win32con.GENERIC_ALL,None)
    try:
        if args.capture:
            dest=evidence/'current'
            dest.mkdir(exist_ok=True)
            with isolated_app(pw,profile,desk_name,desk) as (page,_):
                page.context.new_cdp_session(page).send('Emulation.setDeviceMetricsOverride',
                    dict(width=1920,height=1080,deviceScaleFactor=1,mobile=False))
                ready(page)
                page.wait_for_timeout(2800)
                page.screenshot(path=dest/'00-home.jpg',quality=96)
                for level in ['1226-1951','1226-1898','1226-defense','1226-match','1226-skirmish','1226-rpg','0101-1864','1010-1925']:
                    page.goto('http://tauri.localhost/level.html?id='+level,wait_until='domcontentloaded')
                    page.wait_for_timeout(4800)
                    print(level,page.locator('body').inner_text()[:75].replace('\n',' '),flush=True)
                    assert page.evaluate("document.pointerLockElement===null")
                    page.screenshot(path=dest/(level+'.jpg'),quality=96)
            raise SystemExit(0)
        with isolated_app(pw,profile,desk_name,desk) as (page,display):
            ready(page)
            display(True)
            page.keyboard.press('F11')
            display(False)
            session=page.context.new_cdp_session(page)
            session.send('Emulation.setDeviceMetricsOverride',dict(width=1920,height=1080,deviceScaleFactor=1,mobile=False))
            page.wait_for_timeout(1700)
            page.screenshot(path=evidence/'harbour.png')
            assert page.evaluate("""() => {
                localStorage.setItem('slimefable.web.save.v1','legacy-marker')
                const s=__game.save
                if(s.importEnvelope('{}').ok)return false
                s.data.life.coins=321
                s.add('completed','1116-defense-arecibo-transmission')
                return s.write().ok
            }""")
            print("Saved profile, import disabled",flush=True)
            save_button=page.locator('[data-act=save-mgr]:visible').first
            for attempt in range(3):
                dismiss_starter(page)
                if not save_button.is_visible(): page.keyboard.press("F2")
                page.wait_for_timeout(850)
                if save_button.is_visible(): break
                print("F2 state",page.evaluate("[__game.state,__game.canToggleWorldOverlay(),document.body.innerText.slice(-160)]"))
            if not save_button.is_visible():
                page.screenshot(path=evidence/'menu-blocked.jpg',quality=90)
                raise AssertionError("F2 did not expose the save action")
            save_button.click()
            print('F2 menu opened',flush=True)
            page.locator('.save-modal').wait_for()
            assert page.locator('[data-save-file],[data-act=save-export]').count()==0
            page.screenshot(path=evidence/'profile.jpg',quality=92)
            page.keyboard.press("Escape")
            page.goto('http://tauri.localhost/level.html?id=1116-defense',wait_until="domcontentloaded")
            page.wait_for_function("['setup','wave','interval'].includes(window.__level?.phase)",timeout=100000)
            print('Defense',page.evaluate('__level.phase'),flush=True)
            page.wait_for_timeout(1400)
            page.screenshot(path=evidence/'defense.png')
            page.keyboard.press('F1')
            page.wait_for_timeout(600)
            page.screenshot(path=evidence/'help.jpg',quality=90)
            page.keyboard.press('Escape')
            page.goto('http://tauri.localhost/',wait_until='domcontentloaded')
            ready(page)
            assert page.evaluate("id=>__game.save.data.visited.includes(id)",defense_progress)
            assert page.evaluate("localStorage.getItem('slimefable.web.save.v1')==='legacy-marker'")
            print('Gate, return, storage separation passed',flush=True)
            page.evaluate("localStorage.setItem('slimefable.locale.v1','en')")
        f=vault/'qa1/Save/progress.json'
        assert json.loads(f.read_bytes())['account']=='qa1'
        expected=json.loads(f.read_bytes())['progress']['life']['coins']
        assert expected>=321
        assert 'GATE_3' in json.loads((vault/'qa1/sandbox-achievements.json').read_bytes())
        with isolated_app(pw,profile,desk_name,desk,'qa2') as (page,_):
            ready(page)
            assert page.evaluate("__game.save.data.life.coins<321 && !__game.save.data.completed.length")
            print("Second account starts fresh",flush=True)
            for _ in range(10):
                dismiss_starter(page)
                if page.evaluate("() => {if(__game.state!=='save')__game.openSaveManager();return __game.state==='save'}"):break
                page.wait_for_timeout(500)
            else:
                page.screenshot(path=evidence/'save-blocker.jpg',quality=85)
                raise AssertionError(page.locator('body').inner_text()[-300:])
            page.locator('.save-modal').wait_for()
            page.wait_for_timeout(600)
            menu=page.locator('.save-modal').inner_text()
            page.screenshot(path=evidence/'profile-en.jpg',quality=88)
            assert 'Steam profile' in menu and not any('\u4e00'<=c<='\u9fff' for c in menu), menu
            page.evaluate("localStorage.setItem('slimefable.locale.v1','zh-CN')")
            print("English save menu passed",flush=True)
        vault=Path(temp)/'otherPC'
        transferred=vault/'qa1/Save/progress.json'
        transferred.parent.mkdir(parents=True)
        transferred.write_bytes(f.read_bytes())
        with isolated_app(pw,Path(temp)/'newprofile',desk_name,desk,offline=True) as (page,_):
            ready(page)
            assert page.evaluate("n=>__game.save.data.life.coins===n && __game.save.data.completed.length===1",expected)
            print("Simulated transfer to clean profile, offline local resume passed",flush=True)
        vault=Path(temp)/'vault'
        f.write_bytes(b'broken')
        with isolated_app(pw,profile,desk_name,desk) as (page,_):
            page.get_by_text('恢复本机备份 / Restore local backup',exact=True).click(timeout=60000)
            ready(page)
            assert page.evaluate("n=>__game.save.data.life.coins===n",expected)
            assert (vault/'qa1/damaged.json').read_bytes()==b'broken'
            print('Corrupt main recovered with explicit confirmation',flush=True)
        print('PASS local native QA only. No live Steam calls.',flush=True)
    finally:
        desk.CloseDesktop()
