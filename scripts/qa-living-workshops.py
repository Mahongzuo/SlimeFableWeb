"""Walk the game character from each normal arrival; test live nearby work and terrain."""
import argparse,json,time,math
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/"qa/evidence/living-workshops"
out.mkdir(exist_ok=True,parents=True)
ap=argparse.ArgumentParser()
ap.add_argument("--base",default="http://127.0.0.1:5294/")
ap.add_argument("--regions",nargs="+",default=["beijing","new-york"])
ap.add_argument("--touch",action="store_true")
ap.add_argument("--walk-only",action="store_true")
ap.add_argument("--trace",action="store_true")
ap.add_argument("--controls",action="store_true")
ap.add_argument("--outer-sites",action="store_true")
ap.add_argument("--native",action="store_true")
args=ap.parse_args()
order="japan egypt iceland brazil usa india australia kenya china france italy peru switzerland greece turkey mexico beijing shanghai guangzhou nanjing jinan hangzhou chongqing shenzhen united-kingdom spain morocco norway uae thailand indonesia new-zealand new-york chicago miami new-orleans las-vegas los-angeles san-francisco seattle".split()
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    page=b.new_page(viewport={"width":432 if args.touch else 1050,"height":810 if args.touch else 700},has_touch=args.touch,is_mobile=args.touch)
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));localStorage.setItem('slimefable.locale.v1','"+("en" if args.touch else "zh-CN")+"')")
    if ":5294" in args.base:page.route("**/atlas/vol*.js",lambda route:route.fulfill(path=root/"dist/atlas"/route.request.url.split("/")[-1],content_type="text/javascript"))
    page.on("pageerror",lambda e:print("PAGE",str(e)[:220],flush=True))
    page.goto(args.base+("?city="+args.regions[0] if args.regions[0] in order else ""),wait_until="domcontentloaded",timeout=180000)
    page.wait_for_function("window.__slime?.ready && __game.state==='play'",timeout=240000)
    page.evaluate("()=>{window.a=__game.atlas;window.s=__slime}")
    later=page.get_by_text("Not yet" if args.touch else "暂时不养",exact=True)
    if later.is_visible():later.click()
    for region in args.regions:
        outer=region not in order
        if outer:
            page.evaluate("""r=>{const m=__game.anchors.markers().find(q=>q.island===r&&q.warp==='main');__game.oceanAdventure.travelTo(__game.anchors.byId(m.id));}""",region)
            page.wait_for_function("r=>__game.people.workshops?.area===r&&!s.inputLock",arg=region,timeout=100000)
            page.evaluate("()=>{window.field=__game.people.workshops}")
        else:
            page.wait_for_function("!a.loading",timeout=200000)
            page.evaluate("""async ([v,r])=>{if(a.region?.id.endsWith('/'+r)&&a.active)return;a.book.open();a.book.v=v;a.book.r=undefined;a.book.paint();for(const b of a.book.dialog.querySelectorAll('.wa-card--reg')){b.click();if(a.book.r?.id.endsWith('/'+r)){await a.go(a.book.r,a.book.r.points[0]);return;}}throw Error(r)}""",[order.index(region)//8+1,region])
            page.wait_for_function("a.active && !a.loading && a.local?.workshops",timeout=150000)
            page.evaluate("()=>{window.field=a.local.workshops}")
        info=page.evaluate("""()=>({arrival:[...s.position],entries:field.entries.map(e=>({site:e.site,slot:e.slot,p:e.pos,id:e.p.key,name:e.worker.zh})),route:[]})""")
        assert len(info["entries"])==(32 if outer else 11)
        if args.outer_sites:
            slots=json.loads((root/"src/home/people/map-slots.json").read_text("utf-8"))[region]
            indices={"cangque":[60,63,47],"atlantis":[86,92,44],"four-harbors":[70,73,53]}[region]
            page.evaluate("v=>{window.workshopOuterSeeds=v}",{"original":slots,"new":[slots[i] for i in indices]})
            points=page.evaluate((root/"scripts/sites-living-workshops.js").read_text("utf-8"),region)
            (out/("sites-"+region+".json")).write_text(json.dumps(points),"utf-8")
            print(region,"certified footprints",flush=True)
            continue
        if args.native:
            checked=[];errors=[]
            for e in info["entries"]:
                key=e["id"]
                try:
                    page.evaluate("""([key,outer])=>{const e=field.entries.find(v=>v.p.key===key),p=[e.x,e.y+.1,e.z];
                      if(outer){__game.oceanAdventure.syncSea(e.x,e.z);s.teleport(p);}else a.move(p);
                      s.yaw=.1;s.arm=4;s.play(false);}""",[key,outer])
                    page.wait_for_function("([id,outer])=>(outer?__game.focus?.spot?.id:a.local.spot?.id)===id",arg=[key,outer],timeout=5000)
                    if args.touch:page.locator('[data-act="interact"]:visible').last.tap(timeout=5000)
                    else:page.keyboard.press("f")
                    slot=2 if not outer and e["site"]==3 else e["slot"]
                    page.wait_for_function("([k,n])=>__game.people.panel.open&&__game.people.panel.talking===field.entries.find(e=>e.p.key===k).worker.id&&+__game.people.panel.body.dataset.toolSlot===n",arg=[key,slot],timeout=5000)
                    checked.append(key)
                except Exception as err:errors.append([key,str(err).splitlines()[0]])
                if page.evaluate("__game.people.panel.open"):page.keyboard.press("Escape")
            (out/("input-"+region+("-touch" if args.touch else "-keyboard")+".json")).write_text(json.dumps({"area":region,"checked":checked,"errors":errors}),"utf-8")
            print(region,len(checked),errors,flush=True);continue
        if args.controls:
            controls=page.evaluate((root/"scripts/controls-living-workshops.js").read_text("utf-8"),{"outer":outer,"touch":args.touch})
            (out/("controls-"+region+("-touch" if args.touch else "")+".json")).write_text(json.dumps(controls,ensure_ascii=False),"utf-8")
            print(region,len(controls["checked"]),controls["failures"],flush=True)
            continue
        if args.trace:
            route=page.evaluate((root/"scripts/trace-living-workshops.js").read_text("utf-8"),outer)
            (out/("trace-"+region+".json")).write_text(json.dumps(route,ensure_ascii=False),"utf-8")
            print(region,len(route["sites"]),"walked stops",flush=True)
            continue
        for idx in ([0,4] if outer else [0,2]):
            dest=next(e for e in info["entries"] if e["site"]==idx and e["slot"]==0)
            # Time is game simulation time. Every step applies normal W movement, world contacts and collisions.
            page.keyboard.down("w")
            try:
                walk=page.evaluate((root/"scripts/walk-living-workshops.js").read_text("utf-8"),[dest["id"],outer])
            finally:page.keyboard.up("w")
            info["route"].append(walk)
            if not walk["reached"]:break
            if idx==0 and not args.walk_only:
                page.wait_for_timeout(250)
                page.screenshot(path=out/(region+("-touch" if args.touch else "")+"-field.jpg"),quality=84)
                if args.touch:page.locator('[data-act="interact"]:visible').last.tap()
                else:page.keyboard.press("f")
                page.wait_for_function("__game.people.panel.open",timeout=6000)
                page.keyboard.press("F1")
                assert page.get_by_text("Walk from the harbor" if args.touch else "从港口或主锚出发",exact=False).last.is_visible()
                page.keyboard.press("F1")
                if page.locator(".workshop-scale:visible input").count():
                    page.screenshot(path=out/(region+("-touch" if args.touch else "")+"-bench.jpg"),quality=84)
                    page.locator(".workshop-scale:visible input").evaluate("(s)=>{s.value=parseInt(s.parentNode.style.getPropertyValue('--stop'));s.dispatchEvent(new Event('input',{bubbles:true}))}")
                    page.locator(".workshop-scale:visible").locator("..").locator("button").first.click()
                page.keyboard.press("Escape")
        (out/(region+("-touch" if args.touch else "")+".json")).write_text(json.dumps(info,ensure_ascii=False,indent=1),"utf-8")
        print(region,info["route"],flush=True)
    b.close()
