"""Exercise the eight stories with F or a touchscreen. Position fixtures isolate each prop; walking is tested separately."""
import argparse,base64,io,json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1];out=root/"qa/evidence/living-workshops";out.mkdir(parents=True,exist_ok=True)
ap=argparse.ArgumentParser();ap.add_argument("--base",default="http://127.0.0.1:5180/");ap.add_argument("--touch",action="store_true");ap.add_argument("areas",nargs="+");args=ap.parse_args()
vols={"beijing":3,"new-york":5,"japan":1,"france":2,"united-kingdom":4}
with sync_playwright() as pw:
    b=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    page=b.new_page(viewport={"width":435 if args.touch else 1080,"height":800 if args.touch else 730},has_touch=args.touch,is_mobile=args.touch)
    page.add_init_script("Element.prototype.requestPointerLock=()=>Promise.resolve();if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}));localStorage.setItem('slimefable.locale.v1','"+("en" if args.touch else "zh-CN")+"')")
    page.on("pageerror",lambda e:print("page",str(e)[:170],flush=True))
    page.goto(args.base+("?city="+args.areas[0] if args.areas[0] in vols else ""),wait_until="domcontentloaded",timeout=120000)
    page.wait_for_function("window.__game && window.__slime?.ready && __game.state==='play'",timeout=180000)
    page.evaluate("()=>{window.a=__game.atlas;window.s=__slime}")
    later=page.get_by_text("Not yet" if args.touch else "暂时不养",exact=True)
    if later.is_visible():later.click()
    for area in args.areas:
        outer=area not in vols
        if outer:
            if page.evaluate("a.active"):page.evaluate("()=>{a.home()}")
            page.evaluate("r=>{const m=__game.anchors.markers().find(x=>x.island===r&&x.warp==='main');__game.oceanAdventure.travelTo(__game.anchors.byId(m.id));}",area)
            page.wait_for_function("r=>__game.people.workshops?.area===r&&!s.inputLock",arg=area,timeout=140000)
        else:
            page.wait_for_function("!a.loading",timeout=150000)
            page.evaluate("""async ([r,v])=>{if(a.active&&a.region.id.endsWith('/'+r))return;a.book.open();a.book.v=v;a.book.r=undefined;a.book.paint();for(const b of a.book.dialog.querySelectorAll('.wa-card--reg')){b.click();if(a.book.r?.id.endsWith('/'+r)){await a.go(a.book.r,a.book.r.points[0]);return;}}throw Error(r)}""",[area,vols[area]])
            page.wait_for_function("a.active&&!a.loading&&a.local?.workshops",timeout=150000)
        page.evaluate("outside=>{window.fld=outside?__game.people.workshops:a.local.workshops}",outer)
        start=page.evaluate("__game.save.data.life.coins")
        worker=page.evaluate("fld.entries[0].worker")
        frame_delta=None
        for step in [-1,0,1,2,2]:
            key=page.evaluate("""([i,outer])=>{const e=fld.entries.find(q=>q.site===(i===2&&!outer?3:0)&&q.slot===(i===2&&!outer?0:i));const p=[e.x,e.y+.08,e.z];if(outer){__game.oceanAdventure.syncSea(e.x,e.z);s.teleport(p);}else a.move(p);s.yaw=.1;s.pitch=.13;s.arm=4;s.play(false);return e.p.key;}""",[step,outer])
            page.wait_for_function("([k,outer])=>(outer?__game.focus?.spot?.id:a.local.spot?.id)===k",arg=[key,outer],timeout=9000)
            if args.touch:page.locator('[data-act="interact"]:visible').last.tap()
            else:page.keyboard.press("f")
            page.wait_for_function("__game.people.panel.open")
            print(area,step,key,page.evaluate("()=>({slot:__game.people.panel.body.dataset.toolSlot,pos:s.position,focus:__game.focus?.spot?.id,mode:s.mode})"),flush=True)
            dlg=page.locator(".people-panel[open]")
            if step==-1:
                page.wait_for_function("document.querySelector('dialog[open] .studio-portrait')?.naturalWidth>100",timeout=12000)
                page.screenshot(path=out/(area+"-portrait.jpg"),quality=84)
                dlg.get_by_role("button",name="F1 Help" if args.touch else "F1 帮助",exact=True).click()
                assert page.get_by_text("Walk from the harbor" if args.touch else "从港口或主锚出发",exact=False).last.is_visible()
                page.keyboard.press("F1")
            else:
                scale=dlg.locator(".workshop-scale input")
                inspect_visual=step==2 and worker["work"] in {"garden","lamps","fossil"} and frame_delta is None
                if inspect_visual:
                    canvas=dlg.locator(".workshop-view canvas").first
                    def read_frame():
                        pixels=canvas.evaluate("c=>c.toDataURL('image/png').split(',')[1]")
                        return Image.open(io.BytesIO(base64.b64decode(pixels))).convert("RGB")
                    before=read_frame()
                if scale.count():
                    scale.evaluate("(s)=>{s.value=parseInt(s.parentNode.style.getPropertyValue('--stop'));s.dispatchEvent(new Event('input',{bubbles:true}))}")
                    dlg.locator(".workshop-scale").locator("..").locator("button").first.click()
                else:
                    buttons=dlg.locator(".workshop-instrument button")
                    labels=buttons.all_text_contents()
                    if any("一齿" in s or "one tooth" in s for s in labels):
                        for n in range(4):buttons.first.click()
                        buttons.last.click()
                    elif any("〰" in s for s in labels):buttons.first.click();buttons.nth(1).click()
                    else:
                        for n in range(len(labels)):buttons.nth(n).click()
                print(area,step,dlg.inner_text()[-350:],flush=True)
                page.wait_for_function("([k,n])=>__game.save.data.life.records['studio-stage/'+k]>=n",arg=[worker["id"],step+1],timeout=8000)
                if inspect_visual:
                    after=read_frame()
                    frame_delta=round(max(ImageStat.Stat(ImageChops.difference(before,after)).mean),2)
                    assert frame_delta>.3,(area,"static workbench",frame_delta)
                    pair=Image.new("RGB",(before.width*2,before.height));pair.paste(before,(0,0));pair.paste(after,(before.width,0))
                    pair.save(out/(area+"-workbench-pair.jpg"),quality=92)
                if step==2:page.screenshot(path=out/(area+"-finished.jpg"),quality=83)
            page.keyboard.press("Escape")
        life=page.evaluate("()=>{const l=__game.save.data.life;return {coins:l.coins,photos:Object.keys(l.workshopPhotos||{}),stage:l.records['studio-stage/'+fld.entries[0].worker.id]}}")
        assert life["coins"]==start+15,(start,life)
        if worker["work"]=="photo":
            assert set(life["photos"])=={"reference","print"}
            pair=page.evaluate("__game.save.data.life.workshopPhotos")
            pics=[Image.open(io.BytesIO(base64.b64decode(pair[k].split(",")[1]))).convert("RGB") for k in ["reference","print"]]
            assert all(max(ImageStat.Stat(im).stddev)>9 for im in pics),"Blank street capture"
            for im in pics:
                sky=im.crop((0,0,im.width,im.height//2))
                assert max(ImageStat.Stat(sky).stddev)>25,"Street viewfinder faces a blank wall"
            assert max(ImageStat.Stat(ImageChops.difference(*pics)).mean)>2,"Identical street captures"
            diptych=Image.new("RGB",(640,180));diptych.paste(pics[0],(0,0));diptych.paste(pics[1],(320,0));diptych.save(out/"paris-street-pair.jpg",quality=91)
        (out/(area+"-story.json")).write_text(json.dumps({"id":worker["id"],"firstMeet":3,"work":12,"replay":0,**({"viewDifference":frame_delta} if frame_delta is not None else {}),**life},indent=1),"utf-8")
        print(area,"passed",life,flush=True)
    b.close()
