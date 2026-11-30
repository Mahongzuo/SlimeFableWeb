"""Time the V-key construction entry in two production builds at the same camera."""
import argparse
import importlib.util
import json
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


spec = importlib.util.spec_from_file_location("home_studio", Path(__file__).with_name("qa-home-studio.py"))
studio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(studio)


def sample(browser, directory):
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(studio.Quiet, directory=str(directory))) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        page = browser.new_page(viewport={"width": 1100, "height": 700})
        try:
            page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
              localStorage.setItem('slimefable.web.save.v1', JSON.stringify({
                v:1,quality:'low',homeClockMinute:810,homeWeather:'clear',life:{coins:400}}));""")
            page.goto(f"http://127.0.0.1:{server.server_port}/?perf=1", wait_until="domcontentloaded")
            studio.ready(page)
            page.evaluate("""()=>{window.addEventListener('keydown',event=>{
              if(event.code!=='KeyV')return;
              const start=performance.now();
              function measure(){
                const card=document.querySelector('.build-dock [data-item]');
                if(!card?.getBoundingClientRect().height){requestAnimationFrame(measure);return}
                requestAnimationFrame(()=>{window.entrySample=performance.now()-start});
              }
              requestAnimationFrame(measure);
            },{capture:true,once:true})}""")
            page.keyboard.press("v")
            page.wait_for_function("Number.isFinite(window.entrySample)", timeout=30000)
            return page.evaluate("window.entrySample")
        finally:
            page.close()
            server.shutdown()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("before", type=Path)
    parser.add_argument("after", type=Path, default=studio.ROOT / "dist", nargs="?")
    args = parser.parse_args()
    results = {"beforeMs": [], "afterMs": []}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", headless=True, args=[
            "--use-gl=angle", "--enable-webgl", "--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"])
        for name in ("before", "after", "after", "before", "before", "after"):
            value = sample(browser, getattr(args, name))
            results[name + "Ms"].append(round(value, 1))
            print(name, value, flush=True)
        browser.close()
    (studio.OUT / "home-studio-library-opening.json").write_text(json.dumps(results, indent=2), encoding="utf-8")
