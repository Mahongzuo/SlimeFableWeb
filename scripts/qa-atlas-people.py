"""Visit named residents via the in-world F interaction in an isolated browser."""
import argparse
import json
import math
from pathlib import Path
from playwright.sync_api import sync_playwright,TimeoutError as BrowserTimeout

root=Path(__file__).resolve().parents[1]
out=root/"qa/evidence/atlas-people"
out.mkdir(parents=True,exist_ok=True)
parser=argparse.ArgumentParser()
parser.add_argument("--base",default="http://127.0.0.1:5180/")
parser.add_argument("--pilot",action="store_true")
parser.add_argument("--touch",action="store_true")
parser.add_argument("--english",action="store_true")
parser.add_argument("--regions",nargs="+")
parser.add_argument("--suffix",default="")
args=parser.parse_args()
roster=json.loads((root/"content/people/atlas/profiles.json").read_text(encoding="utf-8"))
if args.pilot:
    ids={"tabei","frida-kahlo","mei-lanfang","louis-armstrong","hadid","tagore","lin-huiyin","jimi-hendrix"}
    roster=[p for p in roster if p["id"] in ids]
regions=list(dict.fromkeys(p["region"] for p in roster))
if args.regions:regions=[r for r in regions if r in args.regions]
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    page=browser.new_page(viewport={"width":412 if args.touch else 1120,"height":840 if args.touch else 740},has_touch=args.touch,is_mobile=args.touch)
    cdp=page.context.new_cdp_session(page) if args.touch else None
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));localStorage.setItem('slimefable.locale.v1','"+("en" if args.english else "zh")+"')")
    if ":5294" in args.base:
        page.route("**/atlas/vol*.js",lambda route:route.fulfill(path=root/"dist/atlas"/route.request.url.split("/")[-1],content_type="text/javascript"))
    page.on("pageerror",lambda err:print("PAGE",str(err)[:200],flush=True))
    page.on("requestfailed",lambda req:print("network",req.url[-90:],req.failure,flush=True) if "/assets/" in req.url else None)
    page.on("response",lambda response:print("HTTP",response.status,response.url[-90:],flush=True) if response.status>=400 else None)
    first_region=regions[0] if regions else ""
    page.goto(args.base+("?city="+first_region if args.touch else ""),wait_until="domcontentloaded",timeout=180000)
    if args.touch:page.wait_for_function("window.__game?.atlas?.active && !__game.atlas.loading",timeout=200000)
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=240000)
    later=page.get_by_text("Not yet" if args.english else "暂时不养",exact=True)
    if later.is_visible():later.click()
    volume_order="japan egypt iceland brazil usa india australia kenya china france italy peru switzerland greece turkey mexico beijing shanghai guangzhou nanjing jinan hangzhou chongqing shenzhen united-kingdom spain morocco norway uae thailand indonesia new-zealand new-york chicago miami new-orleans las-vegas los-angeles san-francisco seattle".split()
    for region in sorted(regions,key=volume_order.index):
        volume=volume_order.index(region)//8+1
        page.evaluate("""async ([v,slug])=>{const a=window.a=__game.atlas;if(a.region?.id.endsWith('/'+slug)&&a.active)return;a.book.open();a.book.v=v;a.book.r=undefined;a.book.paint();
          const cards=[...a.book.dialog.querySelectorAll('.wa-card--reg')];
          for(const b of cards){b.click();const r=a.book.r;if(r?.id.endsWith('/'+slug)){await a.go(r,r.points[0]);return;}}
          throw Error('missing region '+slug)}""",[volume,region])
        page.wait_for_function("a.active && !a.loading && a.local?.residents",timeout=180000)
        assert page.evaluate("()=>a.local.residents.entries.every(e=>a.local.patches.every(p=>Math.hypot(e.x-p.position[0],e.z-p.position[2])>=p.radius+3.4))"),region
        for p in [v for v in roster if v["region"]==region]:
            key=p["id"]
            # All 200 use the live interaction. Pilot runs also drive the last
            # metre with a physical key or emulated touchscreen joystick.
            for angle in [0,math.pi,math.pi*.5,-math.pi*.5]:
                distance=3.75 if args.pilot else 1.85
                page.evaluate("""([k,angle,d])=>{const e=a.local.residents.entries.find(x=>x.profile.id===k);if(!e)throw Error('no standing point '+k);
                  const x=e.x+Math.sin(angle)*d,z=e.z+Math.cos(angle)*d;
                  a.move([x,a.terrain.height(x,z)+.15,z]);__slime.yaw=angle;__slime.arm=4.7;__slime.pitch=.05;__slime.play(false)}""",[key,angle,distance])
                page.wait_for_function("k=>!!a.local.residents.entries.find(e=>e.profile.id===k)?.model?.group.getObjectByName('portrait-head-'+k)",arg=key,timeout=30000)
                if args.pilot:
                    if args.touch:
                        pads=page.locator(".form-controls .form-stick:visible,.wa-water-pad:visible")
                        if not pads.count():
                            page.screenshot(path=out/"mobile-controls.jpg")
                            print("Touch HUD",page.evaluate("()=>[__slime.mode,document.body.className,a.hud.className,document.querySelector('dialog[open]')?.className,[...document.querySelectorAll('[class*=stick]')].map(e=>[e.className,e.offsetWidth,e.offsetHeight])]"),flush=True)
                        pad=pads.last.bounding_box(timeout=6000)
                        cx,cy=pad["x"]+pad["width"]/2,pad["y"]+pad["height"]/2
                        cdp.send("Input.dispatchTouchEvent",dict(type="touchStart",touchPoints=[dict(x=cx,y=cy,id=1)]))
                        cdp.send("Input.dispatchTouchEvent",dict(type="touchMove",touchPoints=[dict(x=cx,y=cy-pad["height"]*.38,id=1)]))
                    else:page.keyboard.down("w")
                try:page.wait_for_function("k=>a.local.spot?.id==='guest-'+k",arg=key,timeout=2700)
                except BrowserTimeout:continue
                finally:
                    if args.pilot and args.touch:cdp.send("Input.dispatchTouchEvent",dict(type="touchEnd",touchPoints=[]))
                    elif args.pilot:page.keyboard.up("w")
                page.screenshot(path=out/(key+args.suffix+"-scene.jpg"),quality=82)
                if not page.evaluate("k=>a.local.spot?.id==='guest-'+k",key):continue
                if args.touch:page.locator('[data-act="interact"]:visible').last.tap(timeout=3000)
                else:page.keyboard.press("f")
                try:page.locator(".people-panel[open]").wait_for(timeout=1500)
                except BrowserTimeout:continue
                break
            else:raise AssertionError("No talk target "+key+" "+str(page.evaluate("()=>[a.local.spot?.id,__slime.mode,__slime.position]")))
            panel=page.locator(".people-panel[open]")
            panel.locator(".atlas-portrait img").wait_for(timeout=5000)
            page.wait_for_function("document.querySelector('.atlas-portrait img')?.naturalWidth>300")
            panel.locator("details").nth(2).wait_for(timeout=10000)
            assert panel.locator(".atlas-speech").inner_text().strip()
            assert int(page.locator(".coins b").first.inner_text())==page.evaluate("a.save.data.life.coins")
            page.screenshot(path=out/(key+args.suffix+"-dialogue.jpg"),quality=84)
            for d in panel.locator("summary").all():d.click()
            panel.locator(".atlas-portrait").click()
            assert panel.locator(".atlas-portrait.expanded").count()
            if args.pilot:page.screenshot(path=out/(key+args.suffix+"-zoom.jpg"),quality=84)
            panel.locator("footer button").first.click()
            assert not panel.locator("main").is_visible()
            page.keyboard.press("Escape")
            assert panel.locator("main").is_visible()
            page.keyboard.press("F1")
            assert not panel.locator("main").is_visible()
            page.keyboard.press("Escape");page.keyboard.press("Escape")
            assert page.evaluate("k=>!!a.save.data.life.records['atlas-guest-'+k]",key)
            print(region,key,"OK",flush=True)
    browser.close()
