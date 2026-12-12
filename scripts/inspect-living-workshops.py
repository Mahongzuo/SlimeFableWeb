"""Inspect production region placements via the atlas travel entry and F/tap interactions."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/"qa/evidence/living-workshops";out.mkdir(exist_ok=True,parents=True)
parser=argparse.ArgumentParser();parser.add_argument("--base",default="http://localhost:5180/");parser.add_argument("--regions",nargs="+");parser.add_argument("--touch",action="store_true");args=parser.parse_args()
order="japan egypt iceland brazil usa india australia kenya china france italy peru switzerland greece turkey mexico beijing shanghai guangzhou nanjing jinan hangzhou chongqing shenzhen united-kingdom spain morocco norway uae thailand indonesia new-zealand new-york chicago miami new-orleans las-vegas los-angeles san-francisco seattle".split()
import os,tempfile,subprocess
trace=os.getenv("SLIME_WORKSHOP_TRACE")=="1"
areas=args.regions or order
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    page=browser.new_page(viewport={"width":430 if args.touch else 1100,"height":800 if args.touch else 720},is_mobile=args.touch,has_touch=args.touch)
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();localStorage.setItem('slimefable.locale.v1','"+("en" if args.touch else "zh-CN")+"');if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))")
    if ":5294" in args.base:page.route("**/atlas/vol*.js",lambda route:route.fulfill(path=root/"dist/atlas"/route.request.url.split("/")[-1],content_type="text/javascript"))
    if os.getenv("SLIME_WORKSHOP_GRAPH")=="1":
        module=Path(tempfile.gettempdir())/"slime-studio-physics.js"
        subprocess.run(["node","--input-type=module","-e","import{build}from'esbuild';await build({entryPoints:['src/slime/world.ts'],bundle:true,format:'esm',outfile:process.argv[1]})",str(module)],cwd=root,check=True)
        page.route("**/_qa_workshop_physics.js",lambda route:route.fulfill(path=module,content_type="text/javascript"))
    page.on("pageerror",lambda e:print("page error",str(e)[:160],flush=True))
    page.goto(args.base+"?city="+areas[0],wait_until="domcontentloaded",timeout=180000)
    page.wait_for_function("window.__game?.atlas?.active&&!__game.atlas.loading",timeout=190000)
    page.evaluate("()=>{window.a=__game.atlas}")
    later=page.get_by_text("Not yet" if args.touch else "暂时不养",exact=True)
    if later.is_visible():later.click()
    results={}
    for area in areas:
        page.evaluate("""async ([v,r])=>{if(a.region.id.endsWith('/'+r))return;a.book.open();a.book.v=v;a.book.r=undefined;a.book.paint();for(const b of a.book.dialog.querySelectorAll('.wa-card--reg')){b.click();if(a.book.r?.id.endsWith('/'+r)){await a.go(a.book.r,a.book.r.points[0]);return;}}throw Error(r)}""",[order.index(area)//8+1,area])
        page.wait_for_function("a.active&&!a.loading&&a.local?.workshops")
        results[area]=page.evaluate("""()=>({spawn:[...__slime.position],sites:a.local.workshops.entries.map(e=>({id:e.p.key,slot:e.slot,site:e.site,pos:e.pos,who:e.worker.zh})),oldGoods:a.local.goods.entries.length,oldPeople:a.local.residents.entries.length})""")
        assert len(results[area]["sites"])==11 and results[area]["oldGoods"]==10 and results[area]["oldPeople"]==5
        (out/("placements-"+areas[0]+".json")).write_text(json.dumps(results,indent=1,ensure_ascii=False),"utf-8")
        if os.getenv("SLIME_WORKSHOP_GRAPH")=="1":
            route=page.evaluate((root/"scripts/graph-living-workshops.js").read_text("utf-8"))
            if len(route["sites"])>=2:
                (out/("trace-"+area+".json")).write_text(json.dumps(route,ensure_ascii=False),"utf-8")
            print(area,len(route["sites"]),route["nodes"],"ground graph stops",flush=True)
        elif trace:
            source=(root/"scripts/trace-living-workshops.js").read_text("utf-8")
            spawn=page.evaluate("[...__slime.position]")
            route=None
            for heading in [0,1.57,-1.57,3.14]:
                page.evaluate("([pos,turn])=>{window.traceTurn=turn;a.move(pos);__slime.play(false);}",[spawn,heading])
                candidate=page.evaluate(source,False)
                if route is None or len(candidate["sites"])>len(route["sites"]):route=candidate
                if len(route["sites"])==4:break
            (out/("trace-"+area+".json")).write_text(json.dumps(route,ensure_ascii=False),"utf-8")
            print(area,len(route["sites"]),"walked stops",flush=True)
        else:print(area,"placed",flush=True)
    browser.close()
