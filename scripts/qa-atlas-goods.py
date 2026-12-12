"""Collect specialties via live interaction in a pointer-lock-disabled browser."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError as WaitTimeout

root = Path(__file__).resolve().parents[1]
out = root / "qa/evidence/atlas-goods"
ap = argparse.ArgumentParser()
ap.add_argument("--base", default="http://127.0.0.1:5180/")
ap.add_argument("--regions", nargs="+")
ap.add_argument("--touch", action="store_true")
ap.add_argument("--inspect-home", action="store_true")
ap.add_argument("--suffix", default="desktop")
args = ap.parse_args()
order = "japan egypt iceland brazil usa india australia kenya china france italy peru switzerland greece turkey mexico beijing shanghai guangzhou nanjing jinan hangzhou chongqing shenzhen united-kingdom spain morocco norway uae thailand indonesia new-zealand new-york chicago miami new-orleans las-vegas los-angeles san-francisco seattle".split()
items = json.loads((root / "content/atlas-goods/items.json").read_text("utf-8"))
regions = args.regions or order
samples = {"local-beijing-douzhi","local-peking-duck","local-jinan-tianmo","local-chongqing-mala-hotpot","local-keepsake-temple-heaven","local-keepsake-cable-car","local-keepsake-jazz-trumpet","local-keepsake-kokeshi","local-keepsake-iznik","local-keepsake-postbox"}
checked = []
if args.inspect_home:samples.update(["local-keepsake-cloisonne-vase","local-keepsake-opera-mask"])
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width":420 if args.touch else 1120,"height":830 if args.touch else 720},is_mobile=args.touch,has_touch=args.touch)
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));localStorage.setItem('slimefable.locale.v1','"+("en" if args.touch else "zh-CN")+"')")
    page.on("pageerror", lambda e: print("PAGE ERROR",str(e)[:180],flush=True))
    page.goto(args.base+"?city="+regions[0],wait_until="domcontentloaded",timeout=180000)
    page.wait_for_function("window.__slime?.ready && __game.state==='play' && __game.atlas.active && !__game.atlas.loading",timeout=200000)
    page.evaluate("()=>{window.a=__game.atlas}")
    later=page.get_by_text("Not yet" if args.touch else "暂时不养",exact=True)
    if later.is_visible():later.click()
    for region in regions:
        page.evaluate("""async ([v,r])=>{if(a.region?.id.endsWith('/'+r)&&a.active)return;a.book.open();a.book.v=v;a.book.r=undefined;a.book.paint();
          for(const b of a.book.dialog.querySelectorAll('.wa-card--reg')){b.click();if(a.book.r?.id.endsWith('/'+r)){await a.go(a.book.r,a.book.r.points[0]);return;}}throw Error(r)}""",[order.index(region)//8+1,region])
        page.wait_for_function("a.active && !a.loading && a.local?.goods")
        entries=page.evaluate("a.local.goods.entries.map(e=>({id:e.item.id,x:e.x,y:e.y,z:e.z}))")
        assert len(entries)==10,(region,entries)
        if region==regions[0]:
            page.keyboard.press("F1")
            page.wait_for_function("a.book.dialog.open && a.book.help")
            assert ("Local specialties" if args.touch else "五卷风物") in page.locator(".wa-book:visible,dialog[open]").last.inner_text()
            page.locator(".wa-help-foot button").scroll_into_view_if_needed()
            page.keyboard.press("F1")
            guide=page.locator('[data-act="guide"]:visible').first
            if guide.count():guide.click()
            else:
                page.keyboard.press("m")
                page.get_by_role("button",name="F1 Help" if args.touch else "F1 帮助",exact=True).click()
            page.wait_for_function("a.book.dialog.open && a.book.help")
            page.locator(".wa-help-foot button").click()
            assert page.evaluate("!a.book.dialog.open && a.active")
            if args.inspect_home:
                page.keyboard.press("m")
                page.get_by_text("◆ 祈年殿木模型",exact=True).click()
                assert page.evaluate("a.tracked.endsWith('/local-keepsake-temple-heaven')")
        for e in entries:
            key=e["id"]
            balance=page.evaluate("a.save.data.life.coins")
            for dx,dz in [(0,1.65),(0,-1.65),(1.65,0),(-1.65,0),(0,0)]:
                page.evaluate("""([key,dx,dz])=>{const e=a.local.goods.entries.find(s=>s.item.id===key),x=e.x+dx,z=e.z+dz;a.move([x,a.terrain.height(x,z)+.15,z]);__slime.yaw=Math.atan2(dx,dz);__slime.arm=3.7;__slime.pitch=.10;__slime.play(false)}""",[key,dx,dz])
                try: page.wait_for_function("k=>a.local.spot?.id===k && a.local.goods.entries.find(e=>e.item.id===k)?.model?.children.length>0",arg=key,timeout=4500)
                except WaitTimeout:continue
                if key in samples:page.screenshot(path=out/(args.suffix+"-"+key+"-field.jpg"),quality=83)
                if args.touch:page.locator('[data-act="interact"]:visible').last.tap(timeout=3500)
                else:page.keyboard.press("f")
                try:page.wait_for_function("k=>a.save.data.life.bag[k]===1",arg=key,timeout=2500)
                except WaitTimeout:continue
                break
            else:raise AssertionError((key,page.evaluate("[a.local.spot?.id,__slime.position,a.book.dialog.open]")))
            assert page.evaluate("k=>!!a.save.data.life.dex[k] && !a.local.goods.entries.find(e=>e.item.id===k).model",key)
            assert page.evaluate("a.save.data.life.coins")==balance+12
            assert int(page.locator(".coins b").first.inner_text())==balance+12
            checked.append(e)
            if key in samples:
                page.keyboard.press("b")
                page.locator('[data-dextab=specialty]:visible').first.click(timeout=5000)
                back=page.locator(".goods-shelf > button")
                if back.is_visible():back.click()
                page.locator('[data-goods-mode=bag]').click()
                page.locator('[data-goods-category]').select_option('souvenir' if key.startswith('local-keepsake-') else 'food')
                page.locator('[data-goods-id="'+key+'"]').click()
                canvas=page.locator(".goods-detail canvas")
                page.wait_for_function("document.querySelector('.goods-detail canvas')?.width>300 || document.querySelector('.goods-detail canvas')?.dataset.engine")
                canvas.focus();page.keyboard.press("ArrowRight")
                page.screenshot(path=out/(args.suffix+"-"+key+"-journal.jpg"),quality=84)
                if key.startswith('local-keepsake-'):
                    assert not page.locator("[data-goods-eat]").count()
                    slot={"local-keepsake-cloisonne-vase":1,"local-keepsake-opera-mask":2}.get(key,0)
                    place=page.locator('[data-goods-slot="'+str(slot)+'"]')
                    place.click()
                    assert place.get_attribute("aria-pressed")=="true"
                    assert page.evaluate("k=>a.save.data.life.bag[k]===1",key)
                else:
                    page.locator("[data-goods-eat]").click()
                    assert page.evaluate("k=>!a.save.data.life.bag[k] && a.save.data.life.dex[k].n===1 && a.save.data.life.home.activeBuffs.some(b=>b.foodId===k)",key)
                page.locator(".goods-shelf > button").click()
                page.locator('[data-goods-mode=all]').click()
                assert page.locator('[data-goods-id="'+key+'"]').is_enabled()
                page.keyboard.press("Escape")
                page.wait_for_function("!__game.life.dexOpen")
        (out/("routes-"+args.suffix+".json")).write_text(json.dumps(checked,ensure_ascii=False,indent=2),"utf-8")
        print(region,len(checked),"verified",flush=True)
    if args.inspect_home:
        key="local-keepsake-temple-heaven"
        page.reload(wait_until="domcontentloaded")
        page.wait_for_function("window.__slime?.ready && __game.atlas.active && !__game.atlas.loading",timeout=180000)
        assert page.evaluate("k=>__game.save.data.life.bag[k]===1 && __game.save.data.life.dex[k].n===1",key)
        page.keyboard.press("m")
        assert page.get_by_text("◇ 祈年殿木模型 · 明日补货",exact=True).count()
        page.locator(".wa-home-btn").click()
        page.wait_for_function("!__game.atlas.active")
        page.wait_for_function("k=>!!__game.cottage.rooms.getObjectByName('courtyard-souvenir-display')?.getObjectByName(k)",arg=key)
        for label,x,z,yaw in [("front",-18.85,20.65,0),("display",-18.85,20.65,0)]:
            if label=="display":
                page.evaluate("()=>{const d=__game.app.director;d.setTime(635);d.mode='clear';d.update(d.weather.time+80)}")
            page.evaluate("""([x,z,yaw])=>{__slime.teleport([x,.28,z]);__slime.yaw=yaw;__slime.arm=1.55;__slime.pitch=.18;__slime.play(false)}""",[x,z,yaw])
            page.wait_for_timeout(700)
            page.screenshot(path=out/("courtyard-"+label+".jpg"),quality=88)
        print("Reload, map tracking, return and courtyard display verified",flush=True)
    browser.close()
