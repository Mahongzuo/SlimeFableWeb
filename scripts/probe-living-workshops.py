"""Report game startup errors during local workshop QA."""
from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
    b=p.chromium.launch(channel="chrome",headless=True)
    page=b.new_page()
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve()")
    page.on("pageerror",lambda e: print("ERROR",str(e),flush=True))
    page.on("console",lambda m: print(m.type,m.text[:200],flush=True) if m.type=="error" else None)
    page.goto(sys.argv[1],wait_until="domcontentloaded",timeout=120000)
    for n in range(10):
        page.wait_for_timeout(1700)
        print(page.evaluate("()=>[document.readyState,typeof __game,window.__game?.state,window.__game?.atlas?.region?.id,document.body.innerText.slice(-200)]"),flush=True)
    b.close()
