"""Follow a map marker, talk twice, reread from B and check a refreshed save."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("--base",default="http://127.0.0.1:5180/")
parser.add_argument("--performance",action="store_true")
args=parser.parse_args()
output=Path(__file__).resolve().parents[1]/"qa/evidence/atlas-people"
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",headless=True,args=["--ignore-gpu-blocklist"])
    page=browser.new_page(viewport=dict(width=1120,height=740))
    page.add_init_script("""Element.prototype.requestPointerLock=()=>Promise.resolve();
      if(!localStorage.getItem('slimefable.web.save.v1'))localStorage.setItem('slimefable.web.save.v1',JSON.stringify({v:1,quality:'medium'}))""")
    page.goto(args.base+"?city=beijing",wait_until="domcontentloaded",timeout=180000)
    ready="window.__game?.atlas?.active && !__game.atlas.loading && __game.atlas.local?.residents.entries.length===5"
    page.wait_for_function(ready,timeout=200000)
    later=page.get_by_text("暂时不养",exact=True)
    if later.is_visible():later.click()
    read=page.evaluate
    read("window.a=__game.atlas;window.res=a.local.residents;window.guest=res.entries[0];__slime.play(false)")
    page.keyboard.press("m")
    marker=page.get_by_role("button",name=read("res.markers()[0].label"),exact=False).first
    marker.click()
    assert read("a.tracked===a.region.id+'/'+guest.p.key")
    page.keyboard.press("m");marker.click()
    assert read("a.tracked===''")
    read("a.move([guest.x,guest.y+.1,guest.z+2]);__slime.yaw=0;__slime.pitch=.05;__slime.play(false)")
    page.wait_for_function("a.local.spot?.id===guest.p.key")
    before=read("a.save.data.life.coins")
    panel=page.locator(".people-panel[open]")
    for _ in range(2):
        page.keyboard.press("f");panel.wait_for()
        panel.locator(".atlas-speech").wait_for()
        assert read("a.save.data.life.coins")==before+3
        assert int(page.locator(".coins b").first.inner_text())==before+3
        page.keyboard.press("Escape")
    key=read("guest.profile.id")
    name=read("guest.profile.zh")
    if args.performance:
        page.wait_for_function("guest.model?.group.getObjectByName('portrait-head-'+guest.profile.id)")
        perf=read("""async()=>{const series=[];for(const visible of [true,false,false,true]){
          const models=res.entries.map(e=>e.model).filter(Boolean);for(const m of models)m.group.visible=visible;
          const times=[];for(let i=0;i<100;i++)times.push(await new Promise(requestAnimationFrame));
          const delta=times.slice(11).map((t,i)=>t-times[i+10]).sort((a,b)=>a-b);
          series.push({visible,models:models.length,samples:delta.length,medianMs:delta[44],p95Ms:delta[84]});
        }return {region:a.region.id,person:guest.profile.id,viewport:[innerWidth,innerHeight],series}}""")
        (output/"performance.json").write_text(json.dumps(perf,indent=2),encoding="utf-8")
    page.reload(wait_until="domcontentloaded",timeout=180000)
    page.wait_for_function(ready,timeout=200000)
    assert read("k=>__game.save.data.life.records['atlas-guest-'+k]===1",key)
    page.keyboard.press("b")
    page.locator("[data-people]:visible").click(timeout=8000)
    page.get_by_role("button",name="五卷寻访",exact=True).click()
    panel.locator("select").select_option("beijing")
    panel.locator('input[type=search]').fill(name)
    card=panel.locator(".people-list button")
    assert card.count()==1
    card.click();panel.locator(".atlas-speech").wait_for()
    assert panel.locator("h2").first.inner_text()==name
    page.screenshot(path=output/"journal-after-reload.jpg",quality=88)
    print("Map tracking and cancellation, repeat reward, reloaded B journal and regional search passed",flush=True)
    browser.close()
