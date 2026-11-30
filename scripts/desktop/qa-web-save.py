"""Export a real browser backup used by the packaged WebView migration smoke test."""
import functools
import http.server
import json
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
destination = Path(sys.argv[1]).resolve()
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root / 'dist'))
with http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = pw.chromium.launch(channel='chrome', headless=True, args=['--ignore-gpu-blocklist', '--mute-audio'])
    page = browser.new_page()
    page.add_init_script("""window.lockRequests = 0;
        Element.prototype.requestPointerLock = () => { window.lockRequests++; return Promise.resolve(); };
        localStorage.setItem('slimefable.web.save.v1', JSON.stringify({v:1,quality:'low',
        completed:['0101-1864'],souvenirs:['0101-1864'],life:{coins:123,home:{ranch:{starter:'later'}}}}));""")
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.wait_for_function("window.__game?.state === 'play'", timeout=180000)
    assert page.locator('[data-act="desktop-fullscreen"]').count() == 0
    assert page.evaluate("""() => { const before = window.lockRequests;
        __slime.requestMouseLook(); return window.lockRequests === before + 1; }""")
    page.locator('[data-act="quick-menu"]').click()
    page.locator('[data-act="save-mgr"]').click()
    with page.expect_download() as download:
        page.locator('[data-act="save-export"]').click()
    download.value.save_as(destination)
    assert json.loads(destination.read_text(encoding='utf-8'))['save']['life']['coins'] == 123
    browser.close()
    server.shutdown()
